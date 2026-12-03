import type { ApiListResponse, PaginatedResult, SelectListItem, ServerSearchModel } from '@/shared/types/api.types';

export type ClientType = 'Bank' | 'Cooperative' | 'Corporate' | 'Finance' | 'Other';

export const CLIENT_TYPE_OPTIONS: { label: string; value: ClientType }[] = [
  { label: 'Bank', value: 'Bank' },
  { label: 'Corporate', value: 'Corporate' },
  { label: 'Finance', value: 'Finance' },
  { label: 'Other', value: 'Other' },
];

export const CLIENT_TYPE_LABELS: Record<number, ClientType> = {
  1: 'Bank',
  2: 'Cooperative',
  3: 'Finance',
  4: 'Other',
};

export interface ClientInfoItem {
  id: number | string;
  fullName: string;
  email: string;
  address: string;
  contactNo: string;
  focalPerson: string;
  focalContactNo: string;
  clientType: ClientType | string;
}

export type ClientInfoSavePayload = ClientInfoItem;

export interface ClientInfoServerSearchRequest {
  model: ServerSearchModel;
  param?: Record<string, unknown>;
}

export interface FetchClientInfoParams {
  search?: string;
  start?: number;
  length?: number;
  signal?: AbortSignal;
}

export type FetchClientInfoResult = PaginatedResult<ClientInfoItem>;

export type { ApiListResponse, SelectListItem, ServerSearchModel };
