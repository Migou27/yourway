import ActivityKit
import SwiftUI
import WidgetKit

@main
struct YourWayLiveActivityBundle: WidgetBundle {
  var body: some Widget {
    if #available(iOS 16.2, *) {
      YourWayLiveActivityWidget()
    }
  }
}

@available(iOS 16.2, *)
private func statusTint(_ status: String) -> Color {
  switch status {
  case "in_exclusion_zone":
    return Color(red: 1.0, green: 0.35, blue: 0.32)
  case "out_of_schedule":
    return Color(red: 1.0, green: 0.62, blue: 0.04)
  case "paused":
    return Color(red: 0.56, green: 0.64, blue: 0.77)
  default:
    return Color(red: 0.18, green: 0.84, blue: 0.60)
  }
}

@available(iOS 16.2, *)
private func statusIcon(_ status: String) -> String {
  switch status {
  case "in_exclusion_zone":
    return "shield.fill"
  case "out_of_schedule":
    return "clock.fill"
  case "paused":
    return "pause.circle.fill"
  default:
    return "figure.walk"
  }
}

@available(iOS 16.2, *)
private func formatKm(_ val: Double) -> String {
  return String(format: "%.1f km", val).replacingOccurrences(of: ".", with: ",")
}

@available(iOS 16.2, *)
struct YourWayLiveActivityWidget: Widget {
  private let cobalt = Color(red: 0.18, green: 0.55, blue: 1.0)
  private let emerald = Color(red: 0.18, green: 0.84, blue: 0.60)
  private let nightBg = Color(red: 0.03, green: 0.05, blue: 0.10)

  var body: some WidgetConfiguration {
    ActivityConfiguration(for: YourWayTrackingAttributes.self) { context in
      HStack(spacing: 14) {
        ZStack {
          Circle()
            .fill(statusTint(context.state.status).opacity(0.22))
            .frame(width: 40, height: 40)
          Image(systemName: statusIcon(context.state.status))
            .font(.system(size: 18, weight: .bold))
            .foregroundColor(statusTint(context.state.status))
        }

        VStack(alignment: .leading, spacing: 3) {
          HStack(spacing: 6) {
            Text("YourWay")
              .font(.system(size: 14, weight: .bold, design: .rounded))
              .foregroundColor(.white)
            Circle()
              .fill(statusTint(context.state.status))
              .frame(width: 6, height: 6)
            Text(context.state.statusLabel)
              .font(.system(size: 12, weight: .semibold))
              .foregroundColor(statusTint(context.state.status))
          }
          Text("Plage \(context.state.scheduleText) · \(context.state.steps) pas")
            .font(.system(size: 11, weight: .medium))
            .foregroundColor(.white.opacity(0.70))
            .monospacedDigit()
        }

        Spacer()

        VStack(alignment: .trailing, spacing: 2) {
          Text(formatKm(context.state.walkingKm))
            .font(.system(size: 17, weight: .heavy, design: .rounded))
            .foregroundColor(emerald)
            .monospacedDigit()
          Text("Total \(formatKm(context.state.distanceKm))")
            .font(.system(size: 11, weight: .semibold))
            .foregroundColor(cobalt)
            .monospacedDigit()
        }
      }
      .padding(.horizontal, 16)
      .padding(.vertical, 14)
      .activityBackgroundTint(nightBg)
      .activitySystemActionForegroundColor(.white)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          HStack(spacing: 6) {
            Image(systemName: statusIcon(context.state.status))
              .font(.system(size: 14, weight: .bold))
              .foregroundColor(statusTint(context.state.status))
            Text(context.state.statusLabel)
              .font(.system(size: 13, weight: .bold, design: .rounded))
              .foregroundColor(.white)
              .lineLimit(1)
          }
          .padding(.leading, 4)
        }

        DynamicIslandExpandedRegion(.trailing) {
          Text(context.state.scheduleText)
            .font(.system(size: 12, weight: .semibold))
            .foregroundColor(.white.opacity(0.75))
            .monospacedDigit()
            .padding(.trailing, 4)
        }

        DynamicIslandExpandedRegion(.bottom) {
          HStack {
            VStack(alignment: .leading, spacing: 2) {
              Text("Marche")
                .font(.system(size: 10, weight: .medium))
                .foregroundColor(.white.opacity(0.65))
              Text(formatKm(context.state.walkingKm))
                .font(.system(size: 16, weight: .heavy, design: .rounded))
                .foregroundColor(emerald)
                .monospacedDigit()
            }
            Spacer()
            VStack(alignment: .center, spacing: 2) {
              Text("Trajet total")
                .font(.system(size: 10, weight: .medium))
                .foregroundColor(.white.opacity(0.65))
              Text(formatKm(context.state.distanceKm))
                .font(.system(size: 16, weight: .heavy, design: .rounded))
                .foregroundColor(cobalt)
                .monospacedDigit()
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
              Text("Pas")
                .font(.system(size: 10, weight: .medium))
                .foregroundColor(.white.opacity(0.65))
              Text("\(context.state.steps)")
                .font(.system(size: 16, weight: .heavy, design: .rounded))
                .foregroundColor(.white)
                .monospacedDigit()
            }
          }
          .padding(.horizontal, 8)
          .padding(.top, 4)
        }
      } compactLeading: {
        HStack(spacing: 4) {
          Image(systemName: statusIcon(context.state.status))
            .font(.system(size: 12, weight: .bold))
            .foregroundColor(statusTint(context.state.status))
        }
        .padding(.leading, 2)
      } compactTrailing: {
        Text(formatKm(context.state.distanceKm))
          .font(.system(size: 12, weight: .bold, design: .rounded))
          .foregroundColor(context.state.status == "active" ? emerald : statusTint(context.state.status))
          .monospacedDigit()
          .padding(.trailing, 2)
      } minimal: {
        Image(systemName: statusIcon(context.state.status))
          .font(.system(size: 12, weight: .bold))
          .foregroundColor(statusTint(context.state.status))
      }
      .keylineTint(statusTint(context.state.status))
    }
  }
}
