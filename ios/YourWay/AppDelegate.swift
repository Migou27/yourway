internal import Expo
import React
import ReactAppDependencyProvider
import CoreMotion

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?
  private let pedometer = CMPedometer()

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    YourWayBackgroundLocationGuardian.shared.handleAppLaunch(launchOptions: launchOptions)
    startNativePedometerSync()
    NotificationCenter.default.addObserver(
      forName: UIApplication.didBecomeActiveNotification,
      object: nil,
      queue: .main
    ) { [weak self] _ in
      self?.queryTodayPedometer()
    }

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  private func startNativePedometerSync() {
    guard CMPedometer.isDistanceAvailable() || CMPedometer.isStepCountingAvailable() else { return }
    queryTodayPedometer()
    let startOfDay = Calendar.current.startOfDay(for: Date())
    pedometer.startUpdates(from: startOfDay) { [weak self] data, error in
      guard error == nil, let data = data else { return }
      self?.persistPedometerData(data)
    }
  }

  private func queryTodayPedometer() {
    guard CMPedometer.isDistanceAvailable() || CMPedometer.isStepCountingAvailable() else { return }
    let startOfDay = Calendar.current.startOfDay(for: Date())
    pedometer.queryPedometerData(from: startOfDay, to: Date()) { [weak self] data, error in
      guard error == nil, let data = data else { return }
      self?.persistPedometerData(data)
    }
  }

  private func persistPedometerData(_ data: CMPedometerData) {
    let steps = data.numberOfSteps.intValue
    let distanceMeters = data.distance?.doubleValue ?? (Double(steps) * 0.74)
    let formatter = DateFormatter()
    formatter.dateFormat = "yyyy-MM-dd"
    let dateKey = formatter.string(from: Date())

    let defaults = UserDefaults.standard
    defaults.set(distanceMeters, forKey: "yourway_pedometer_distance_m")
    defaults.set(steps, forKey: "yourway_pedometer_steps")
    defaults.set(dateKey, forKey: "yourway_pedometer_date")

    if let docsDir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
      let fileURL = docsDir.appendingPathComponent("yourway_pedometer.json")
      let payload: [String: Any] = [
        "dateKey": dateKey,
        "distanceMeters": round(distanceMeters),
        "steps": steps,
        "updatedAt": Date().timeIntervalSince1970 * 1000
      ]
      if let jsonData = try? JSONSerialization.data(withJSONObject: payload, options: []) {
        try? jsonData.write(to: fileURL, options: .atomic)
      }
    }
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    bridge.bundleURL ?? bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: ".expo/.virtual-metro-entry")
#else
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
