import Foundation
import UIKit
import CoreLocation
import React

final class YourWayBackgroundLocationGuardian: NSObject, CLLocationManagerDelegate {
  static let shared = YourWayBackgroundLocationGuardian()

  private let manager = CLLocationManager()
  private let ioQueue = DispatchQueue(label: "com.miguelfenerol.yourway.bgloc.io")
  private let enabledKey = "yourway_native_bg_tracking_enabled"
  private let bufferFileName = "yourway_native_bg_locations.json"
  private var isConfigured = false

  private var isTrackingEnabled: Bool {
    if UserDefaults.standard.object(forKey: enabledKey) == nil { return true }
    return UserDefaults.standard.bool(forKey: enabledKey)
  }

  private func configureIfNeeded() {
    guard !isConfigured else { return }
    isConfigured = true
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyBest
    manager.distanceFilter = 20
    manager.activityType = .otherNavigation
    manager.allowsBackgroundLocationUpdates = true
    manager.pausesLocationUpdatesAutomatically = false
    manager.showsBackgroundLocationIndicator = true
  }

  private var hasAlwaysAuth: Bool {
    manager.authorizationStatus == .authorizedAlways
  }

  func handleAppLaunch(launchOptions: [UIApplication.LaunchOptionsKey: Any]?) {
    DispatchQueue.main.async {
      self.configureIfNeeded()
      guard self.isTrackingEnabled, self.hasAlwaysAuth else { return }
      self.manager.startMonitoringSignificantLocationChanges()
      if launchOptions?[.location] != nil {
        self.manager.startUpdatingLocation()
      }
    }
  }

  func setTrackingEnabled(_ enabled: Bool) {
    UserDefaults.standard.set(enabled, forKey: enabledKey)
    DispatchQueue.main.async {
      self.configureIfNeeded()
      if enabled && self.hasAlwaysAuth {
        self.manager.startMonitoringSignificantLocationChanges()
      } else {
        self.manager.stopMonitoringSignificantLocationChanges()
        self.manager.stopUpdatingLocation()
      }
    }
  }

  func consumeBufferedLocations(completion: @escaping ([[String: Any]]) -> Void) {
    DispatchQueue.main.async {
      if UIApplication.shared.applicationState != .background {
        self.manager.stopUpdatingLocation()
      }
    }
    ioQueue.async {
      guard let url = self.bufferFileURL(),
            let data = try? Data(contentsOf: url),
            let parsed = try? JSONSerialization.jsonObject(with: data, options: []) as? [[String: Any]] else {
        completion([])
        return
      }
      try? FileManager.default.removeItem(at: url)
      completion(parsed)
    }
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    if isTrackingEnabled && hasAlwaysAuth {
      manager.startMonitoringSignificantLocationChanges()
    }
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard isTrackingEnabled else { return }
    let inBackground = UIApplication.shared.applicationState == .background
    guard inBackground else { return }

    let valid = locations.filter { $0.horizontalAccuracy > 0 && $0.horizontalAccuracy <= 250 }
    guard !valid.isEmpty else { return }

    let entries: [[String: Any]] = valid.map { loc in
      let tsMs = loc.timestamp.timeIntervalSince1970 * 1000.0
      return [
        "timestamp": tsMs,
        "coords": [
          "latitude": loc.coordinate.latitude,
          "longitude": loc.coordinate.longitude,
          "accuracy": loc.horizontalAccuracy,
          "speed": loc.speed >= 0 ? loc.speed : -1,
          "heading": loc.course >= 0 ? loc.course : -1
        ]
      ]
    }

    ioQueue.async {
      guard let url = self.bufferFileURL() else { return }
      var existing: [[String: Any]] = []
      if let data = try? Data(contentsOf: url),
         let decoded = try? JSONSerialization.jsonObject(with: data, options: []) as? [[String: Any]] {
        existing = decoded
      }
      existing.append(contentsOf: entries)
      if existing.count > 1500 {
        existing = Array(existing.suffix(1500))
      }
      if let out = try? JSONSerialization.data(withJSONObject: existing, options: []) {
        try? out.write(to: url, options: .atomic)
      }
    }
  }

  private func bufferFileURL() -> URL? {
    FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first?
      .appendingPathComponent(bufferFileName)
  }
}

@objc(YourWayBackgroundLocation)
class YourWayBackgroundLocationModule: NSObject {
  @objc static func requiresMainQueueSetup() -> Bool {
    return true
  }

  @objc(setTrackingEnabled:)
  func setTrackingEnabled(_ enabled: Bool) {
    YourWayBackgroundLocationGuardian.shared.setTrackingEnabled(enabled)
  }

  @objc(consumeBufferedLocations:rejecter:)
  func consumeBufferedLocations(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    YourWayBackgroundLocationGuardian.shared.consumeBufferedLocations { items in
      resolve(items)
    }
  }
}
