import AppKit
import SwiftUI
import Testing

@testable import CometOverlayUI

@MainActor
@Test
func customStampImageIsDrawnAtTheFrameSizeRegardlessOfItsOriginalSize() throws {
  for originalSide in [16.0, 400.0] {
    let image = NSImage(size: NSSize(width: originalSide, height: originalSide))
    let host = NSHostingView(
      rootView: AnimatedStampImage(image: image).frame(width: 52, height: 52)
    )
    host.frame = NSRect(x: 0, y: 0, width: 600, height: 600)
    host.layoutSubtreeIfNeeded()

    let imageView = try #require(imageViews(in: host).first)
    #expect(imageView.frame.size == CGSize(width: 52, height: 52))
  }
}

@MainActor
private func imageViews(in view: NSView) -> [NSImageView] {
  view.subviews.flatMap { subview in
    (subview as? NSImageView).map { [$0] } ?? imageViews(in: subview)
  }
}
