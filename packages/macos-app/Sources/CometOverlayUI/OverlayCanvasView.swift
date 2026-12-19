import AppKit
import CometOverlayCore
import SwiftUI

public struct OverlayCanvasView: View {
  @ObservedObject private var model: OverlaySceneModel

  public init(model: OverlaySceneModel) {
    self.model = model
  }

  public var body: some View {
    GeometryReader { geometry in
      ZStack(alignment: .topLeading) {
        ForEach(model.comments) { item in
          CommentOverlayView(
            item: item,
            canvasSize: geometry.size,
            settings: model.displaySettings
          )
        }
        ForEach(model.stamps) { item in
          StampOverlayView(
            item: item,
            canvasSize: geometry.size,
            settings: model.displaySettings
          )
        }
        ForEach(model.stampBursts) { item in
          StampBurstView(
            item: item,
            canvasSize: geometry.size,
            settings: model.displaySettings
          )
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .clipped()
      .allowsHitTesting(false)
    }
    .background(Color.clear)
  }
}

/// 黒文字は暗い背景に埋もれるため白いぼかしで縁取り、それ以外は黒い影を付ける。
private struct CommentLegibilityShadow: ViewModifier {
  let isBlackText: Bool

  func body(content: Content) -> some View {
    if isBlackText {
      // 1 回だと薄いので重ねて縁取りの濃さを出す
      content
        .shadow(color: .white, radius: 1)
        .shadow(color: .white, radius: 2)
        .shadow(color: .white.opacity(0.9), radius: 4)
    } else {
      content.shadow(color: .black.opacity(0.9), radius: 2, x: 1, y: 1)
    }
  }
}

private struct CommentOverlayView: View {
  let item: RenderedComment
  let canvasSize: CGSize
  let settings: OverlayDisplaySettings

  @State private var hasStarted = false
  @State private var isVisible = false

  var body: some View {
    let fontSize = baseFontSize * CGFloat(settings.sizeScale)
    let text = Text(item.comment.content)
      .font(.system(size: fontSize, weight: .bold))
      .foregroundStyle(Color(hex: item.comment.style.color))
      .modifier(CommentLegibilityShadow(isBlackText: isBlackText))
      .opacity(settings.commentOpacity)
    let animatedText = text.modifier(CommentEffect(animation: item.comment.style.animation))

    Group {
      switch item.placement {
      case .scrolling:
        animatedText
          .fixedSize()
          .position(
            x: hasStarted
              ? CommentScrollGeometry.endCenterX(halfExtent: scrollHalfExtent(fontSize: fontSize))
              : CommentScrollGeometry.startCenterX(
                canvasWidth: canvasSize.width,
                halfExtent: scrollHalfExtent(fontSize: fontSize)
              ),
            y: scrollingY(fontSize: fontSize)
          )
      case .fixedTop:
        animatedText.position(
          x: canvasSize.width / 2,
          y: max(verticalBounds.lowerBound + fontSize / 2, canvasSize.height * 0.08)
        )
      case .fixedBottom:
        animatedText
          .position(x: canvasSize.width / 2, y: verticalBounds.upperBound - fontSize / 2)
      }
    }
    .opacity(item.placement == .scrolling && !isVisible ? 0 : 1)
    .task {
      guard item.placement == .scrolling else { return }
      try? await Task.sleep(for: .seconds(item.delay))
      guard !Task.isCancelled else { return }
      var transaction = Transaction()
      transaction.disablesAnimations = true
      withTransaction(transaction) {
        isVisible = true
      }
      await Task.yield()
      withAnimation(.linear(duration: item.duration)) {
        hasStarted = true
      }
    }
  }

  private var isBlackText: Bool {
    item.comment.style.color
      .trimmingCharacters(in: CharacterSet.alphanumerics.inverted) == "000000"
  }

  private var baseFontSize: CGFloat {
    switch item.comment.style.size {
    case .small:
      30
    case .medium:
      45
    case .large:
      60
    }
  }

  private func scrollHalfExtent(fontSize: CGFloat) -> CGFloat {
    CommentScrollGeometry.halfExtent(
      textWidth: CommentScrollGeometry.textWidth(of: item.comment.content, fontSize: fontSize)
    )
  }

  private func scrollingY(fontSize: CGFloat) -> CGFloat {
    let visibleHeight = verticalBounds.upperBound - verticalBounds.lowerBound
    let laneHeight = max(48, fontSize * 1.35)
    let laneCount = max(1, Int(visibleHeight / laneHeight))
    return verticalBounds.lowerBound + (CGFloat(item.lane % laneCount) + 0.5) * laneHeight
  }

  private var verticalBounds: ClosedRange<CGFloat> {
    let safeInset = canvasSize.height * 0.05
    let displayAreaBottom = canvasSize.height * CGFloat(settings.displayArea.heightFraction)
    return safeInset...max(safeInset, min(displayAreaBottom, canvasSize.height - safeInset))
  }
}

/// 流れるコメントの始点と終点を、文字の実際の幅から決める。
/// 文字数からの見積もりだと全角文字の幅が足りず、左端で見切れる前に止まって見えるため。
enum CommentScrollGeometry {
  /// 影のぼかしとずれが文字の外へはみ出す分
  static let shadowMargin: CGFloat = 8
  /// bounce で横に伸びる最大の倍率（CommentEffectMotion の landing と合わせる）
  static let maxEffectScaleX: CGFloat = 1.24

  static func textWidth(of content: String, fontSize: CGFloat) -> CGFloat {
    let font = NSFont.systemFont(ofSize: fontSize, weight: .bold)
    return ceil((content as NSString).size(withAttributes: [.font: font]).width)
  }

  /// 中心から、見えている部分の端までの距離
  static func halfExtent(textWidth: CGFloat) -> CGFloat {
    textWidth * maxEffectScaleX / 2 + shadowMargin
  }

  static func startCenterX(canvasWidth: CGFloat, halfExtent: CGFloat) -> CGFloat {
    canvasWidth + halfExtent
  }

  static func endCenterX(halfExtent: CGFloat) -> CGFloat {
    -halfExtent
  }
}

private struct CommentEffect: ViewModifier {
  let animation: CommentAnimation?
  @State private var startedAt = Date.timeIntervalSinceReferenceDate

  func body(content: Content) -> some View {
    TimelineView(
      .animation(
        minimumInterval: 1.0 / 60.0,
        paused: animation == nil || animation == CommentAnimation.none
      )
    ) { timeline in
      let elapsed = timeline.date.timeIntervalSinceReferenceDate - startedAt
      let transform = CommentEffectMotion.transform(for: animation, at: elapsed)
      content
        .opacity(CommentEffectMotion.opacity(for: animation, at: elapsed))
        .scaleEffect(
          x: transform.scaleX,
          y: transform.scaleY,
          anchor: .bottom
        )
        .offset(y: transform.verticalOffset)
    }
  }
}

struct CommentEffectTransform: Equatable {
  let verticalOffset: CGFloat
  let scaleX: CGFloat
  let scaleY: CGFloat

  static let identity = CommentEffectTransform(verticalOffset: 0, scaleX: 1, scaleY: 1)
}

enum CommentEffectMotion {
  private static let blinkDuration: TimeInterval = 0.7
  private static let bounceDuration: TimeInterval = 1.4
  private static let shakeDuration: TimeInterval = 0.16

  static func opacity(for animation: CommentAnimation?, at elapsed: TimeInterval) -> Double {
    guard animation == .blink else { return 1 }
    let phase = elapsed * 2 * Double.pi / blinkDuration
    return 0.625 + 0.375 * cos(phase)
  }

  static func transform(
    for animation: CommentAnimation?,
    at elapsed: TimeInterval
  ) -> CommentEffectTransform {
    switch animation {
    case .bounce:
      return bounceTransform(at: elapsed)
    case .shake:
      let phase = elapsed * 2 * Double.pi / shakeDuration
      return CommentEffectTransform(
        verticalOffset: 6 * CGFloat(sin(phase)),
        scaleX: 1,
        scaleY: 1
      )
    default:
      return .identity
    }
  }

  private static func bounceTransform(at elapsed: TimeInterval) -> CommentEffectTransform {
    let remainder = elapsed.truncatingRemainder(dividingBy: bounceDuration)
    let phase = (remainder >= 0 ? remainder : remainder + bounceDuration) / bounceDuration

    let rest = CommentEffectTransform.identity
    let anticipation = CommentEffectTransform(verticalOffset: 8, scaleX: 1.18, scaleY: 0.78)
    let launch = CommentEffectTransform(verticalOffset: 0, scaleX: 0.86, scaleY: 1.22)
    let apex = CommentEffectTransform(verticalOffset: -72, scaleX: 0.94, scaleY: 1.08)
    let landing = CommentEffectTransform(verticalOffset: 6, scaleX: 1.24, scaleY: 0.72)
    let rebound = CommentEffectTransform(verticalOffset: -20, scaleX: 0.96, scaleY: 1.06)

    switch phase {
    case ..<0.10:
      return interpolate(phase, fromTime: 0, toTime: 0.10, from: rest, to: anticipation)
    case ..<0.18:
      return interpolate(
        phase,
        fromTime: 0.10,
        toTime: 0.18,
        from: anticipation,
        to: launch
      )
    case ..<0.48:
      return interpolate(phase, fromTime: 0.18, toTime: 0.48, from: launch, to: apex)
    case ..<0.74:
      return interpolate(phase, fromTime: 0.48, toTime: 0.74, from: apex, to: landing)
    case ..<0.82:
      return interpolate(phase, fromTime: 0.74, toTime: 0.82, from: landing, to: rest)
    case ..<0.90:
      return interpolate(phase, fromTime: 0.82, toTime: 0.90, from: rest, to: rebound)
    default:
      return interpolate(phase, fromTime: 0.90, toTime: 1, from: rebound, to: rest)
    }
  }

  private static func interpolate(
    _ phase: Double,
    fromTime: Double,
    toTime: Double,
    from: CommentEffectTransform,
    to: CommentEffectTransform
  ) -> CommentEffectTransform {
    let progress = (phase - fromTime) / (toTime - fromTime)
    let eased = progress * progress * (3 - 2 * progress)

    func value(_ start: CGFloat, _ end: CGFloat) -> CGFloat {
      start + (end - start) * CGFloat(eased)
    }

    return CommentEffectTransform(
      verticalOffset: value(from.verticalOffset, to.verticalOffset),
      scaleX: value(from.scaleX, to.scaleX),
      scaleY: value(from.scaleY, to.scaleY)
    )
  }
}

private struct StampOverlayView: View {
  let item: RenderedStamp
  let canvasSize: CGSize
  let settings: OverlayDisplaySettings

  @State private var appeared = false
  @State private var fadingOut = false
  @State private var image: NSImage?
  @State private var imageReady = false

  var body: some View {
    StampFaceView(
      stamp: item.message.stamp,
      size: size,
      image: image,
      isReady: imageReady
    )
    .frame(width: size, height: size)
    .position(x: position.x, y: position.y)
    .shadow(color: .white.opacity(0.8), radius: 10)
    .scaleEffect(appeared ? 1 : 0.82)
    .animation(.spring(response: 0.22, dampingFraction: 0.72), value: appeared)
    .opacity(appeared && !fadingOut ? settings.stampOpacity : 0)
    .animation(.easeOut(duration: 0.18), value: appeared)
    .animation(.easeOut(duration: 0.48), value: fadingOut)
    .task {
      image = await loadStampImage(for: item.message.stamp)
      imageReady = true
      await Task.yield()
      appeared = true
      try? await Task.sleep(for: .milliseconds(650))
      guard !Task.isCancelled else { return }
      fadingOut = true
    }
  }

  private var size: CGFloat { 52 * CGFloat(settings.sizeScale) }

  private var position: CGPoint {
    let safeInset = canvasSize.height * 0.05
    let displayAreaBottom = canvasSize.height * CGFloat(settings.displayArea.heightFraction)
    let bottom = max(safeInset, min(displayAreaBottom, canvasSize.height - safeInset))
    let topCenter = min(bottom, safeInset + size / 2)
    let bottomCenter = max(topCenter, bottom - size / 2)
    let normalizedY = CGFloat(min(max(item.position.y, 0), 1))
    return CGPoint(
      x: CGFloat(min(max(item.position.x, 0.05), 0.95)) * canvasSize.width,
      y: topCenter + normalizedY * (bottomCenter - topCenter)
    )
  }
}

private struct StampBurstView: View {
  let item: RenderedStampBurst
  let canvasSize: CGSize
  let settings: OverlayDisplaySettings

  @State private var popped = false
  @State private var burst = false
  @State private var image: NSImage?
  @State private var imageReady = false

  private var tier: CGFloat { CGFloat(min(item.comboCount, 20) / 5) }
  private var size: CGFloat { (220 + (tier - 1) * 70) * CGFloat(settings.sizeScale) }
  private var center: CGPoint {
    CGPoint(
      x: canvasSize.width * CGFloat(item.position.x),
      y: canvasSize.height * CGFloat(item.position.y)
    )
  }

  var body: some View {
    ZStack {
      StampFaceView(
        stamp: item.stamp,
        size: size,
        image: image,
        isReady: imageReady
      )
      .frame(width: size, height: size)
      .scaleEffect(burst ? 1.7 : (popped ? 1 : 0))
      .opacity(burst ? 0 : settings.stampOpacity)
      .shadow(color: .white.opacity(0.9), radius: 14)
      .animation(
        burst
          ? .easeIn(duration: 0.25)
          : .timingCurve(0.34, 1.56, 0.64, 1, duration: 0.2),
        value: burst ? 2 : (popped ? 1 : 0)
      )

      if burst {
        ForEach(0..<24, id: \.self) { index in
          StampBurstParticle(
            stamp: item.stamp,
            image: image,
            index: index,
            distanceScale: 1 + (tier - 1) * 0.2,
            sizeScale: CGFloat(settings.sizeScale),
            opacity: settings.stampOpacity
          )
        }
      }
    }
    .position(center)
    .task {
      image = await loadStampImage(for: item.stamp)
      imageReady = true
      await Task.yield()
      popped = true
      try? await Task.sleep(for: .milliseconds(550))
      guard !Task.isCancelled else { return }
      burst = true
    }
  }
}

private struct StampBurstParticle: View {
  let stamp: Stamp
  let image: NSImage?
  let index: Int
  let distanceScale: CGFloat
  let sizeScale: CGFloat
  let opacity: Double

  @State private var scattered = false
  @State private var fadedOut = false
  @State private var angle: CGFloat
  @State private var distance: CGFloat

  init(
    stamp: Stamp,
    image: NSImage?,
    index: Int,
    distanceScale: CGFloat,
    sizeScale: CGFloat,
    opacity: Double
  ) {
    self.stamp = stamp
    self.image = image
    self.index = index
    self.distanceScale = distanceScale
    self.sizeScale = sizeScale
    self.opacity = opacity
    _angle = State(
      initialValue: CGFloat(index) / 24 * .pi * 2
    )
    // Chrome拡張と同じ220〜520px。スタンプ自体のサイズだけmacOS向けに抑える。
    _distance = State(initialValue: CGFloat.random(in: 220...520) * distanceScale)
  }

  var body: some View {
    StampFaceView(
      stamp: stamp,
      size: 36 * sizeScale,
      image: image,
      isReady: true
    )
    .frame(width: 36 * sizeScale, height: 36 * sizeScale)
    .scaleEffect(scattered ? 0.4 : 1)
    .offset(
      x: scattered ? cos(angle) * distance : 0,
      y: scattered ? sin(angle) * distance : 0
    )
    .animation(.linear(duration: 0.9), value: scattered)
    .opacity(fadedOut ? 0 : opacity)
    .animation(.easeIn(duration: 0.9), value: fadedOut)
    .task {
      await Task.yield()
      scattered = true
      await Task.yield()
      fadedOut = true
    }
  }
}

private struct StampFaceView: View {
  let stamp: Stamp
  let size: CGFloat
  let image: NSImage?
  let isReady: Bool

  var body: some View {
    Group {
      if let image {
        AnimatedStampImage(image: image)
      } else if !isReady {
        Color.clear
      } else {
        Text(stamp.name.split(separator: " ").first.map(String.init) ?? stamp.name)
          .font(.system(size: size))
          .lineLimit(1)
      }
    }
  }
}

struct AnimatedStampImage: NSViewRepresentable {
  let image: NSImage

  func makeNSView(context: Context) -> NSImageView {
    let imageView = NSImageView()
    imageView.imageAlignment = .alignCenter
    imageView.imageScaling = .scaleProportionallyUpOrDown
    imageView.animates = true
    return imageView
  }

  func updateNSView(_ imageView: NSImageView, context: Context) {
    // NSImageViewはGIFのフレームを再生できる。SwiftUIのImageは先頭フレームで静止する。
    if imageView.image !== image {
      imageView.image = image
    }
    imageView.animates = true
  }

  // NSImageViewは元画像の大きさを固有サイズとして持ち、frameを指定しても画像の大きさで描かれる。
  // 呼び出し側が決めた枠いっぱいに収め、画像の大きさに関係なく同じサイズで表示する。
  func sizeThatFits(
    _ proposal: ProposedViewSize,
    nsView: NSImageView,
    context: Context
  ) -> CGSize? {
    proposal.replacingUnspecifiedDimensions(by: .zero)
  }
}

private func loadStampImage(for stamp: Stamp) async -> NSImage? {
  guard
    stamp.category == .custom,
    !stamp.imageUrl.isEmpty,
    let url = URL(string: stamp.imageUrl),
    let data = try? await StampImageCache.shared.data(for: url)
  else { return nil }
  return NSImage(data: data)
}

extension Color {
  init(hex: String) {
    let value = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
    var parsed: UInt64 = 0
    guard value.count == 6, Scanner(string: value).scanHexInt64(&parsed) else {
      self = .white
      return
    }
    self.init(
      red: Double((parsed >> 16) & 0xff) / 255,
      green: Double((parsed >> 8) & 0xff) / 255,
      blue: Double(parsed & 0xff) / 255
    )
  }
}
