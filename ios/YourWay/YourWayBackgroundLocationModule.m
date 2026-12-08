#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(YourWayBackgroundLocation, NSObject)

RCT_EXTERN_METHOD(setTrackingEnabled:(BOOL)enabled)

RCT_EXTERN_METHOD(
  consumeBufferedLocations:(RCTPromiseResolveBlock)resolve
  rejecter:(RCTPromiseRejectBlock)reject
)

@end
