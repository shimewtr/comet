import AppKit
import CometOverlayCore
import Testing

@testable import CometOverlayUI

@Test
func presentationTimerWindowExpandsOnlyForHoverOrExpiration() {
  let normal = PresentationTimerSnapshot(
    status: .running,
    remainingSeconds: 600,
    attention: .normal
  )
  let expired = PresentationTimerSnapshot(
    status: .running,
    remainingSeconds: 0,
    attention: .expired
  )

  let compactSize = PresentationTimerWindowMetrics.size(for: normal, isHovered: false)
  let hoverSize = PresentationTimerWindowMetrics.size(for: normal, isHovered: true)
  let expiredSize = PresentationTimerWindowMetrics.size(for: expired, isHovered: false)

  #expect(compactSize.width < expiredSize.width)
  #expect(compactSize.height < expiredSize.height)
  #expect(expiredSize.width < hoverSize.width)
  #expect(expiredSize.height < hoverSize.height)
  #expect(
    PresentationTimerWindowMetrics.size(for: expired, isHovered: true) == hoverSize
  )
}

@Test
func expandedTimerFrameKeepsTheCompactHoverAreaInsideIt() {
  let screen = CGRect(x: 0, y: 0, width: 1_512, height: 982)
  let compact = CGRect(
    x: screen.midX - PresentationTimerWindowMetrics.compactSize.width / 2,
    y: screen.maxY - PresentationTimerWindowMetrics.compactSize.height - 20,
    width: PresentationTimerWindowMetrics.compactSize.width,
    height: PresentationTimerWindowMetrics.compactSize.height
  )

  let expanded = PresentationTimerWindowMetrics.resizedFrame(
    from: compact,
    to: PresentationTimerWindowMetrics.expandedSize,
    within: screen
  )

  #expect(expanded.contains(compact))
}

@Test
func timerWindowLeavesRoomForTheWarningGlow() {
  #expect(
    PresentationTimerWindowMetrics.effectInset
      > PresentationTimerWindowMetrics.maximumGlowRadius
  )
}

@Test
func timerCardSizePreservesTheGlowInsetForEveryState() {
  let normal = PresentationTimerSnapshot(
    status: .running,
    remainingSeconds: 600,
    attention: .normal
  )
  let expired = PresentationTimerSnapshot(
    status: .running,
    remainingSeconds: 0,
    attention: .expired
  )

  for (snapshot, isHovered) in [(normal, false), (expired, false), (normal, true)] {
    let windowSize = PresentationTimerWindowMetrics.size(
      for: snapshot,
      isHovered: isHovered
    )
    let cardSize = PresentationTimerWindowMetrics.cardSize(
      for: snapshot,
      isHovered: isHovered
    )

    #expect(windowSize.width - cardSize.width == PresentationTimerWindowMetrics.effectInset * 2)
    #expect(
      windowSize.height - cardSize.height == PresentationTimerWindowMetrics.effectInset * 2
    )
  }
}

@Test
func timerHoverAreaMatchesTheDrawnCardInsteadOfTheWindow() {
  let normal = PresentationTimerSnapshot(
    status: .running,
    remainingSeconds: 600,
    attention: .normal
  )
  let windowFrame = CGRect(
    origin: CGPoint(x: 400, y: 600),
    size: PresentationTimerWindowMetrics.expandedSize
  )
  let cardSize = PresentationTimerWindowMetrics.cardSize(for: normal, isHovered: true)
  let inset = PresentationTimerWindowMetrics.effectInset

  let card = PresentationTimerWindowMetrics.cardFrame(
    inWindowFrame: windowFrame,
    cardSize: cardSize
  )

  #expect(card == windowFrame.insetBy(dx: inset, dy: inset))
  #expect(card.contains(CGPoint(x: windowFrame.midX, y: windowFrame.midY)))
  #expect(!card.contains(CGPoint(x: windowFrame.minX + inset / 2, y: windowFrame.midY)))
  #expect(!card.contains(CGPoint(x: windowFrame.midX, y: windowFrame.minY + inset / 2)))
}

@Test
func compactTimerCardStaysAtTheTopCenterOfAnExpandedWindow() {
  let normal = PresentationTimerSnapshot(
    status: .running,
    remainingSeconds: 600,
    attention: .normal
  )
  let windowFrame = CGRect(
    origin: .zero,
    size: PresentationTimerWindowMetrics.expandedSize
  )
  let compactCard = PresentationTimerWindowMetrics.cardFrame(
    inWindowFrame: windowFrame,
    cardSize: PresentationTimerWindowMetrics.cardSize(for: normal, isHovered: false)
  )

  #expect(compactCard.midX == windowFrame.midX)
  #expect(compactCard.maxY == windowFrame.maxY - PresentationTimerWindowMetrics.effectInset)
  #expect(compactCard.height < windowFrame.height / 2)
}
