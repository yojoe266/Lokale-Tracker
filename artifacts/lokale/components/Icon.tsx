import React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle,
  ChevronRight,
  Clock,
  Copy,
  LogIn,
  Lock,
  Map,
  MapPin,
  MoreVertical,
  Plus,
  ThumbsDown,
  ThumbsUp,
  Users,
  X,
  type LucideIcon,
} from "lucide-react-native";

export type IconName =
  | "plus"
  | "log-in"
  | "map-pin"
  | "clock"
  | "users"
  | "thumbs-up"
  | "thumbs-down"
  | "map"
  | "check"
  | "copy"
  | "lock"
  | "chevron-right"
  | "check-circle"
  | "more-vertical"
  | "alert-circle"
  | "x";

const REGISTRY: Record<IconName, LucideIcon> = {
  plus: Plus,
  "log-in": LogIn,
  "map-pin": MapPin,
  clock: Clock,
  users: Users,
  "thumbs-up": ThumbsUp,
  "thumbs-down": ThumbsDown,
  map: Map,
  check: Check,
  copy: Copy,
  lock: Lock,
  "chevron-right": ChevronRight,
  "check-circle": CheckCircle,
  "more-vertical": MoreVertical,
  "alert-circle": AlertCircle,
  x: X,
};

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 16, color, strokeWidth = 2 }: IconProps) {
  const Component = REGISTRY[name];
  return <Component size={size} color={color} strokeWidth={strokeWidth} />;
}
