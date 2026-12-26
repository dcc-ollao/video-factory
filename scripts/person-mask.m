#import <Foundation/Foundation.h>
#import <Vision/Vision.h>
#import <CoreVideo/CoreVideo.h>
#import <CoreGraphics/CoreGraphics.h>

// Flujo de entrada RGBA sin cabecera y salida gris de ocho bits, una máscara por cuadro.
int main(int argc, const char **argv) {
  @autoreleasepool {
    if (argc != 4) return 2;
    int width=atoi(argv[1]),height=atoi(argv[2]),frames=atoi(argv[3]);
    if(width<=0 || height<=0 || width>2048 || height>2048 || frames<1) return 2;
    VNGeneratePersonSegmentationRequest *request=[VNGeneratePersonSegmentationRequest new];
    request.qualityLevel=VNGeneratePersonSegmentationRequestQualityLevelAccurate;
    request.outputPixelFormat=kCVPixelFormatType_OneComponent8;
    VNSequenceRequestHandler *handler=[VNSequenceRequestHandler new];
    CGColorSpaceRef gray=CGColorSpaceCreateDeviceGray();
    CGColorSpaceRef rgb=CGColorSpaceCreateDeviceRGB();
    size_t area=(size_t)width*height;
    void *input=malloc(area*4),*output=malloc(area);
    if(!input || !output) return 3;
    for(int i=0;i<frames;i++) @autoreleasepool {
      if(fread(input,4,area,stdin)!=area)return 4;
      CGDataProviderRef pixels=CGDataProviderCreateWithData(NULL,input,area*4,NULL);
      CGImageRef image=CGImageCreate(width,height,8,32,width*4,rgb,kCGImageAlphaNoneSkipLast,pixels,NULL,false,kCGRenderingIntentDefault);
      NSError *error=nil;
      BOOL success=[handler performRequests:@[request] onCGImage:image error:&error];
      CGImageRelease(image);
      CGDataProviderRelease(pixels);
      if(!success || !request.results.count){NSLog(@"Vision %@",error);return 5;}
      CVPixelBufferRef mask=request.results.firstObject.pixelBuffer;
      CVPixelBufferLockBaseAddress(mask,kCVPixelBufferLock_ReadOnly);
      CGContextRef source=CGBitmapContextCreate(CVPixelBufferGetBaseAddress(mask),CVPixelBufferGetWidth(mask),CVPixelBufferGetHeight(mask),8,CVPixelBufferGetBytesPerRow(mask),gray,kCGImageAlphaNone);
      CGContextRef target=CGBitmapContextCreate(output,width,height,8,width,gray,kCGImageAlphaNone);
      if(!source || !target)return 6;
      CGImageRef frame=CGBitmapContextCreateImage(source);
      CGContextSetInterpolationQuality(target,kCGInterpolationHigh);
      CGContextDrawImage(target,CGRectMake(0,0,width,height),frame);
      CGImageRelease(frame);CGContextRelease(target);CGContextRelease(source);
      CVPixelBufferUnlockBaseAddress(mask,kCVPixelBufferLock_ReadOnly);
      if(fwrite(output,1,area,stdout)!=area)return 7;
    }
    free(input);free(output);
    CGColorSpaceRelease(gray);CGColorSpaceRelease(rgb);
  }
  return 0;
}
