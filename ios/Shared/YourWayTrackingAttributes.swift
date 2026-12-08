import Foundation
import ActivityKit

@available(iOS 16.2, *)
public struct YourWayTrackingAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    public var status: String
    public var statusLabel: String
    public var distanceKm: Double
    public var walkingKm: Double
    public var steps: Int
    public var scheduleText: String

    public init(
      status: String,
      statusLabel: String,
      distanceKm: Double,
      walkingKm: Double,
      steps: Int,
      scheduleText: String
    ) {
      self.status = status
      self.statusLabel = statusLabel
      self.distanceKm = distanceKm
      self.walkingKm = walkingKm
      self.steps = steps
      self.scheduleText = scheduleText
    }
  }

  public var sessionTitle: String

  public init(sessionTitle: String = "YourWay") {
    self.sessionTitle = sessionTitle
  }
}
