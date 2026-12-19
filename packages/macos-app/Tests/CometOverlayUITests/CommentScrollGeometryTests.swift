import CoreGraphics
import Testing

@testable import CometOverlayUI

@Test
func scrollingCommentEndsAfterItsRightEdgeLeavesTheCanvas() {
  let fontSize: CGFloat = 45
  let width = CommentScrollGeometry.textWidth(of: "全角の長いコメントが流れていく", fontSize: fontSize)
  let halfExtent = CommentScrollGeometry.halfExtent(textWidth: width)
  let endCenter = CommentScrollGeometry.endCenterX(halfExtent: halfExtent)

  // bounce で横に伸びた状態でも、右端が画面の左端より左にある
  #expect(endCenter + width * CommentScrollGeometry.maxEffectScaleX / 2 < 0)
}

@Test
func scrollingCommentStartsBeyondTheRightEdgeOfTheCanvas() {
  let width = CommentScrollGeometry.textWidth(of: "wwwwww", fontSize: 60)
  let halfExtent = CommentScrollGeometry.halfExtent(textWidth: width)
  let startCenter = CommentScrollGeometry.startCenterX(canvasWidth: 1440, halfExtent: halfExtent)

  #expect(startCenter - width * CommentScrollGeometry.maxEffectScaleX / 2 > 1440)
}

@Test
func fullWidthTextIsMeasuredWiderThanTheOldCharacterCountEstimate() {
  let fontSize: CGFloat = 45
  let content = "こんにちは世界"
  let oldEstimate = CGFloat(content.count) * fontSize * 0.7

  #expect(CommentScrollGeometry.textWidth(of: content, fontSize: fontSize) > oldEstimate)
}
