import { create } from "zustand";

export type AlertType = "success" | "error" | "warning" | "info";

export interface Alert {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  duration?: number;
  timestamp: number;
}

interface AlertsState {
  alerts: Alert[];
  maxAlerts: number;

  addAlert: (alert: Omit<Alert, "id" | "timestamp">) => void;
  removeAlert: (id: string) => void;
  clearAll: () => void;

  success: (title: string, message: string, duration?: number) => void;
  error: (title: string, message: string, duration?: number) => void;
  warning: (title: string, message: string, duration?: number) => void;
  info: (title: string, message: string, duration?: number) => void;
}

export const useAlertStore = create<AlertsState>((set, get) => ({
  alerts: [],
  maxAlerts: 5,

  addAlert: (alertData) => {
    const id = `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const alert: Alert = {
      ...alertData,
      id,
      timestamp: Date.now(),
      duration: alertData.duration ?? 5000,
    };

    set((state) => {
      const newAlerts = [...state.alerts, alert];
      if (newAlerts.length > state.maxAlerts) {
        newAlerts.shift();
      }
      return { alerts: newAlerts };
    });

    const duration = alert.duration ?? 5000;
    if (duration > 0) {
      setTimeout(() => {
        get().removeAlert(id);
      }, duration);
    }
  },

  removeAlert: (id) => {
    set((state) => ({
      alerts: state.alerts.filter((alert) => alert.id !== id),
    }));
  },

  clearAll: () => {
    set({ alerts: [] });
  },

  success: (title, message, duration) => {
    get().addAlert({ type: "success", title, message, duration });
  },

  error: (title, message, duration) => {
    get().addAlert({
      type: "error",
      title,
      message,
      duration: duration ?? 8000,
    });
  },

  warning: (title, message, duration) => {
    get().addAlert({ type: "warning", title, message, duration });
  },

  info: (title, message, duration) => {
    get().addAlert({ type: "info", title, message, duration });
  },
}));
