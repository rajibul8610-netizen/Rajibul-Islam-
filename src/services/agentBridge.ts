import { Capacitor, registerPlugin } from '@capacitor/core';
import { AgentActionPlan } from '../types/chat';

export interface AgentBridgeStatus {
  isNativeAndroid: boolean;
  accessibilityEnabled: boolean;
  allowedApps: string[];
}

export interface AgentExecutionResult {
  success: boolean;
  executedSteps: number;
  message: string;
}

interface NativeAgentBridgePlugin {
  getStatus(): Promise<{ accessibilityEnabled: boolean; allowedApps: string[] }>;
  openAccessibilitySettings(): Promise<void>;
  executePlan(options: {
    planJson: string;
    confirmed: boolean;
  }): Promise<AgentExecutionResult>;
}

const NativeAgentBridge = registerPlugin<NativeAgentBridgePlugin>('AgentBridge');

export async function getAgentBridgeStatus(): Promise<AgentBridgeStatus> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return {
      isNativeAndroid: false,
      accessibilityEnabled: false,
      allowedApps: ['Facebook', 'Messenger', 'TikTok', 'WhatsApp'],
    };
  }

  try {
    const status = await NativeAgentBridge.getStatus();
    return {
      isNativeAndroid: true,
      accessibilityEnabled: Boolean(status.accessibilityEnabled),
      allowedApps: status.allowedApps ?? ['Facebook', 'Messenger', 'TikTok', 'WhatsApp'],
    };
  } catch {
    return {
      isNativeAndroid: true,
      accessibilityEnabled: false,
      allowedApps: ['Facebook', 'Messenger', 'TikTok', 'WhatsApp'],
    };
  }
}

export async function openAndroidAccessibilitySettings(): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return false;
  }
  await NativeAgentBridge.openAccessibilitySettings();
  return true;
}

export async function executeAgentPlanOnDevice(
  plan: AgentActionPlan,
  confirmed: boolean
): Promise<AgentExecutionResult> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return {
      success: false,
      executedSteps: 0,
      message:
        'ওয়েব প্রিভিউ মোডে স্ক্রিন অটোমেশন চালানো যায় না। Android APK-তে ইনস্টল করে Accessibility Service চালু করলে এই ভ্যালিডেটেড স্টেপগুলো ফোনে স্বয়ংক্রিয়ভাবে চলবে।',
    };
  }

  return NativeAgentBridge.executePlan({
    planJson: JSON.stringify(plan),
    confirmed,
  });
}
