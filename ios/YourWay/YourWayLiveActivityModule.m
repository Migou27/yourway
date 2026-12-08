#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(YourWayLiveActivity, NSObject)

RCT_EXTERN_METHOD(
  isSupported:(RCTPromiseResolveBlock)resolve
  rejecter:(RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  startOrUpdate:(NSString *)status
  statusLabel:(NSString *)statusLabel
  distanceKm:(nonnull NSNumber *)distanceKm
  walkingKm:(nonnull NSNumber *)walkingKm
  steps:(nonnull NSNumber *)steps
  scheduleText:(NSString *)scheduleText
  resolver:(RCTPromiseResolveBlock)resolve
  rejecter:(RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  stop:(RCTPromiseResolveBlock)resolve
  rejecter:(RCTPromiseRejectBlock)reject
)

@end
