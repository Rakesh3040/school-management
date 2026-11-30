import { Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { LookupKind } from '../core/lookup.service';
import { Role } from '../core/models';
import { ToastService } from '../core/toast.service';

export interface Choice { value: any; label: string; }

export interface FieldConfig {
  key: string;
  label: string;
  type?: 'text' | 'email' | 'number' | 'date' | 'time' | 'select' | 'textarea' | 'checkbox' | 'photo';
  required?: boolean;
  lookup?: LookupKind;
  options?: Choice[];
  /** key of another select field; this field's lookup options are filtered by parentId */
  dependsOn?: string;
  full?: boolean;
  min?: number;
  max?: number;
  pattern?: string;
  default?: any;
  help?: string;
}

export interface ColumnConfig {
  key: string;
  label: string;
  /** server-side sort key (must be allowed by the API); omit for non-sortable columns */
  sort?: string;
  type?: 'text' | 'date' | 'time' | 'badge' | 'money' | 'datetime';
  get?: (row: any) => any;
  /** show the label of the lookup option whose id is in row[key] */
  lookup?: LookupKind;
  emptyLabel?: string;
}

export interface FilterConfig { key: string; label: string; lookup?: LookupKind; options?: Choice[]; dependsOn?: string; }

export interface CrudContext { router: Router; api: ApiService; toast: ToastService; reload: () => void; }

export interface RowAction {
  label: string;
  danger?: boolean;
  show?: (row: any) => boolean;
  run: (row: any, ctx: CrudContext) => void;
}

export interface CrudConfig {
  title: string;
  subtitle?: string;
  entity: string;
  endpoint: string;
  listEndpoint?: string;
  columns: ColumnConfig[];
  fields: FieldConfig[];
  filters?: FilterConfig[];
  /** placeholder of the search box; omit to hide search */
  search?: string;
  defaultSort?: string;
  /** false when the endpoint returns a plain array instead of a Page */
  paged?: boolean;
  create?: Role[];
  edit?: Role[];
  remove?: Role[];
  /** load GET endpoint/{id} before editing (list rows are lightweight projections) */
  detailOnEdit?: boolean;
  toForm?: (row: any) => any;
  toPayload?: (value: any) => any;
  rowActions?: RowAction[];
  headerLinks?: { label: string; to: string; roles?: Role[] }[];
  rowLink?: (row: any) => string[];
  emptyText?: string;
}
