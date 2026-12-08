import Foundation
import UIKit
import ActivityKit
import React

@objc(YourWayLiveActivity)
class YourWayLiveActivityModule: NSObject {
  private var trackingActive = false
  private var cachedStatus = "active"
  private var cachedStatusLabel = "Suivi actif"
  private var cachedDistanceKm: Double = 0
  private var cachedWalkingKm: Double = 0
  private var cachedSteps: Int = 0
  private var cachedScheduleText = "08:00 – 20:00"

  override init() {
    super.init()
    let center = NotificationCenter.default
    center.addObserver(
      self,
      selector: #selector(handleWillResignActive),
      name: UIApplication.willResignActiveNotification,
      object: nil
    )
    center.addObserver(
      self,
      selector: #selector(handleDidEnterBackground),
      name: UIApplication.didEnterBackgroundNotification,
      object: nil
    )
    center.addObserver(
      self,
      selector: #selector(handleDidBecomeActive),
      name: UIApplication.didBecomeActiveNotification,
      object: nil
    )
    center.addObserver(
      self,
      selector: #selector(handleWillTerminate),
      name: UIApplication.willTerminateNotification,
      object: nil
    )
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
  }

  @objc static func requiresMainQueueSetup() -> Bool {
    return true
  }

  @objc private func handleWillResignActive() {
    guard trackingActive else { return }
    presentOrUpdateLiveActivity()
  }

  @objc private func handleDidEnterBackground() {
    endAllLiveActivitiesWithBgTask()
  }

  @objc private func handleDidBecomeActive() {
    endAllLiveActivities()
  }

  @objc private func handleWillTerminate() {
    endAllLiveActivities()
  }

  private func presentOrUpdateLiveActivity() {
    guard #available(iOS 16.2, *) else { return }
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }

    let state = YourWayTrackingAttributes.ContentState(
      status: cachedStatus,
      statusLabel: cachedStatusLabel,
      distanceKm: cachedDistanceKm,
      walkingKm: cachedWalkingKm,
      steps: cachedSteps,
      scheduleText: cachedScheduleText
    )

    Task {
      let content = ActivityContent(state: state, staleDate: nil)
      if let existing = Activity<YourWayTrackingAttributes>.activities.first {
        await existing.update(content)
        return
      }
      do {
        let attributes = YourWayTrackingAttributes(sessionTitle: "YourWay")
        _ = try Activity<YourWayTrackingAttributes>.request(
          attributes: attributes,
          content: content,
          pushType: nil
        )
      } catch {
        // Ignoré si refusé par iOS
      }
    }
  }

  private func endAllLiveActivities() {
    guard #available(iOS 16.2, *) else { return }
    Task {
      for activity in Activity<YourWayTrackingAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
    }
  }

  private func endAllLiveActivitiesWithBgTask() {
    guard #available(iOS 16.2, *) else { return }
    var bgTaskId: UIBackgroundTaskIdentifier = .invalid
    bgTaskId = UIApplication.shared.beginBackgroundTask(withName: "EndYourWayLiveActivity") {
      if bgTaskId != .invalid {
        UIApplication.shared.endBackgroundTask(bgTaskId)
        bgTaskId = .invalid
      }
    }
    Task {
      for activity in Activity<YourWayTrackingAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      if bgTaskId != .invalid {
        await MainActor.run {
          UIApplication.shared.endBackgroundTask(bgTaskId)
        }
      }
    }
  }

  @objc(isSupported:rejecter:)
  func isSupported(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    if #available(iOS 16.2, *) {
      resolve(ActivityAuthorizationInfo().areActivitiesEnabled)
    } else {
      resolve(false)
    }
  }

  @objc(startOrUpdate:statusLabel:distanceKm:walkingKm:steps:scheduleText:resolver:rejecter:)
  func startOrUpdate(
    _ status: String,
    statusLabel: String,
    distanceKm: NSNumber,
    walkingKm: NSNumber,
    steps: NSNumber,
    scheduleText: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    trackingActive = true
    cachedStatus = status
    cachedStatusLabel = statusLabel
    cachedDistanceKm = distanceKm.doubleValue
    cachedWalkingKm = walkingKm.doubleValue
    cachedSteps = steps.intValue
    cachedScheduleText = scheduleText

    DispatchQueue.main.async {
      if UIApplication.shared.applicationState == .inactive {
        self.presentOrUpdateLiveActivity()
      } else {
        self.endAllLiveActivities()
      }
      resolve(true)
    }
  }

  @objc(stop:rejecter:)
  func stop(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    trackingActive = false
    endAllLiveActivities()
    resolve(true)
  }
}
