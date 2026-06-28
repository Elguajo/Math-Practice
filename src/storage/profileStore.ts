import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  type ChildProfile,
  createChildProfile,
  normalizeProfile,
} from "../core/mathPracticeEngine";

const PROFILE_KEY = "math_practice_kids.profile.v1";

export async function loadProfile(): Promise<ChildProfile> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_KEY);
    return raw ? normalizeProfile(JSON.parse(raw)) : createChildProfile();
  } catch {
    return createChildProfile();
  }
}

export async function saveProfile(profile: ChildProfile): Promise<void> {
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(normalizeProfile(profile)));
}

export async function clearProfile(): Promise<ChildProfile> {
  const freshProfile = createChildProfile();
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(freshProfile));
  return freshProfile;
}
