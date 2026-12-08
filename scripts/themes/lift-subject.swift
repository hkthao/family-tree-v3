// Tách chủ thể khỏi nền bằng Vision (macOS 14+): swift lift-subject.swift in.jpg out.png → PNG nền trong suốt cho ảnh chân trang của chủ đề.
import Foundation
import Vision
import CoreImage
import AppKit

// Tách chủ thể khỏi nền (Vision foreground instance mask) → PNG nền trong suốt.
let args = CommandLine.arguments
guard args.count == 3, let img = NSImage(contentsOfFile: args[1]), let tiff = img.tiffRepresentation, let ci = CIImage(data: tiff) else { print("bad input"); exit(1) }
let req = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: ci, options: [:])
try handler.perform([req])
guard let obs = req.results?.first else { print("no subject"); exit(2) }
let pb = try obs.generateMaskedImage(ofInstances: obs.allInstances, from: handler, croppedToInstancesExtent: true)
let out = CIImage(cvPixelBuffer: pb)
let ctx = CIContext()
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
try ctx.writePNGRepresentation(of: out, to: URL(fileURLWithPath: args[2]), format: .RGBA8, colorSpace: cs)
print("ok", args[2])
