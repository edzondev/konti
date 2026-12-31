import {
  impactAsync,
  ImpactFeedbackStyle,
  notificationAsync,
  NotificationFeedbackType,
} from "expo-haptics";

/** Not every phone can vibrate, and that is never an error for the user. */
const ignore = () => {};
export const vibrateOnShot = () => void impactAsync(ImpactFeedbackStyle.Light).catch(ignore);
export const vibrateOnResult = (good: boolean) =>
  void notificationAsync(
    good ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning,
  ).catch(ignore);
