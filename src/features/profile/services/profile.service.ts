import axios from 'axios';
import api from '@/interceptors/interceptors';
import {
  clearAllStorage,
  getAuthUser,
  getRememberMe,
  setAuthUser,
} from '@/auth/services/auth-session';
import type {
  ChangePasswordPayload,
  ProfileActionResult,
  UpdateProfilePayload,
  UserProfile,
} from '../types/profile.types';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';
const PROFILE_URL = `${API_BASE_URL}/User/Profile`;
const CHANGE_PASSWORD_URL = `${API_BASE_URL}/User/Changepassword`;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' ? (value as UnknownRecord) : {};
}

function pickString(obj: UnknownRecord, keys: string[], fallback = ''): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim() !== '') return val.trim();
    if (typeof val === 'number') return String(val);
  }
  return fallback;
}

function extractMessage(payload: unknown, fallback: string): string {
  if (typeof payload === 'string' && payload.trim()) return payload;
  const obj = asRecord(payload);
  const err = obj.errors;
  const errMsg = Array.isArray(err)
    ? err.map(String).join(', ')
    : err && typeof err === 'object'
      ? Object.values(err as UnknownRecord)
          .flat()
          .map(String)
          .join(', ')
      : '';

  const candidate =
    obj.message ??
    obj.Message ??
    obj.msg ??
    obj.title ??
    obj.error ??
    (errMsg || undefined);

  return typeof candidate === 'string' && candidate.trim()
    ? candidate
    : fallback;
}

function isSuccessResponse(payload: unknown, status?: number): boolean {
  if (status && (status < 200 || status >= 300)) return false;
  if (payload == null) return true;
  if (typeof payload === 'boolean') return payload;
  const obj = asRecord(payload);
  if (typeof obj.success === 'boolean') return obj.success;
  if (typeof obj.isSuccess === 'boolean') return obj.isSuccess;
  if (typeof obj.Succeeded === 'boolean') return obj.Succeeded;
  if (typeof obj.succeeded === 'boolean') return obj.succeeded;
  if (obj.statusCode && Number(obj.statusCode) >= 400) return false;
  if (obj.error) return false;
  if (
    obj.errors &&
    (Array.isArray(obj.errors)
      ? obj.errors.length > 0
      : Object.keys(asRecord(obj.errors)).length > 0)
  ) {
    return false;
  }
  const respType = String(obj.responseType ?? '').toLowerCase();
  if (respType.includes('fail') || respType.includes('error')) return false;
  return true;
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    const msg = extractMessage(data, '');
    if (msg) return msg;
    if (error.message) return error.message;
  } else if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function toUserProfile(payload: unknown): UserProfile {
  const root = asRecord(payload);
  const inner = asRecord(root.data ?? root.result ?? root.user ?? root);
  const src = Object.keys(inner).length > 0 ? inner : root;
  const authUser = getAuthUser();
  const [fallbackFirst = '', ...restName] = (authUser?.name ?? '').split(' ');
  const fallbackLast = restName.join(' ');

  return {
    id: (src.id ?? src.Id ?? src.userId ?? src.UserId ?? authUser?.id) as
      | string
      | number
      | undefined,
    firstName: pickString(src, ['firstName', 'FirstName'], fallbackFirst),
    lastName: pickString(src, ['lastName', 'LastName'], fallbackLast),
    email: pickString(src, ['email', 'Email'], authUser?.email ?? ''),
    userName: pickString(
      src,
      ['userName', 'UserName', 'username', 'Username'],
      authUser?.username ?? '',
    ),
    phoneNumber: pickString(src, [
      'phoneNumber',
      'PhoneNumber',
      'phone',
      'Phone',
    ]),
    role: pickString(src, ['role', 'Role'], authUser?.role ?? ''),
    department: pickString(
      src,
      ['department', 'Department'],
      authUser?.department ?? '',
    ),
    status: pickString(src, ['status', 'Status'], authUser?.status ?? 'Active'),
  };
}

function syncSessionUser(profile: UpdateProfilePayload): void {
  const existing = getAuthUser();
  if (!existing) return;
  const fullName = `${profile.firstName} ${profile.lastName}`.trim();
  setAuthUser(
    {
      ...existing,
      name: fullName || profile.userName || existing.name,
      username: profile.userName || existing.username,
      email: profile.email || existing.email,
    },
    getRememberMe() ?? true,
  );
}

export async function getProfile(
  signal?: AbortSignal,
): Promise<ProfileActionResult<UserProfile>> {
  try {
    const res = await api.get(PROFILE_URL, { signal });
    const ok = isSuccessResponse(res.data, res.status);
    if (!ok) {
      return {
        success: false,
        message: extractMessage(res.data, 'Failed to load profile.'),
      };
    }
    const profile = toUserProfile(res.data);
    return {
      success: true,
      message: extractMessage(res.data, 'Profile loaded successfully.'),
      data: profile,
    };
  } catch (error) {
    return {
      success: false,
      message: extractErrorMessage(error, 'Failed to load profile.'),
    };
  }
}

export async function updateProfile(
  payload: UpdateProfilePayload,
): Promise<ProfileActionResult<UserProfile>> {
  const body: UpdateProfilePayload = {
    firstName: (payload.firstName ?? '').trim(),
    lastName: (payload.lastName ?? '').trim(),
    email: (payload.email ?? '').trim(),
    userName: (payload.userName ?? '').trim(),
    phoneNumber: (payload.phoneNumber ?? '').trim(),
  };

  try {
    const res = await api.put(PROFILE_URL, body);
    const ok = isSuccessResponse(res.data, res.status);
    if (!ok) {
      return {
        success: false,
        message: extractMessage(res.data, 'Failed to update profile.'),
      };
    }
    syncSessionUser(body);
    const updated = res.data ? toUserProfile(res.data) : body;
    return {
      success: true,
      message: extractMessage(res.data, 'Profile updated successfully.'),
      data: {
        ...updated,
        firstName: updated.firstName || body.firstName,
        lastName: updated.lastName || body.lastName,
        email: updated.email || body.email,
        userName: updated.userName || body.userName,
        phoneNumber: updated.phoneNumber || body.phoneNumber,
      },
    };
  } catch (error) {
    return {
      success: false,
      message: extractErrorMessage(error, 'Failed to update profile.'),
    };
  }
}

export async function changePassword(
  payload: ChangePasswordPayload,
): Promise<ProfileActionResult> {
  const body: ChangePasswordPayload = {
    currentPassword: payload.currentPassword,
    newPassword: payload.newPassword,
    confirmPassword: payload.confirmPassword,
  };

  try {
    const res = await api.put(CHANGE_PASSWORD_URL, body);
    const ok = isSuccessResponse(res.data, res.status);
    if (!ok) {
      return {
        success: false,
        message: extractMessage(res.data, 'Failed to change password.'),
      };
    }
    clearAllStorage();
    return {
      success: true,
      message: extractMessage(res.data, 'Password changed successfully.'),
      data: res.data,
    };
  } catch (error) {
    return {
      success: false,
      message: extractErrorMessage(error, 'Failed to change password.'),
    };
  }
}

export const profileService = {
  getProfile,
  updateProfile,
  changePassword,
};
