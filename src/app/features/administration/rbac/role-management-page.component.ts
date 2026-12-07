import { AC_KPI_VISIBILITY } from '../../../shared/ui/kpi-visibility';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthStore } from '../../../core/auth/auth.store';
import { I18nService } from '../../../core/i18n/i18n.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AcAdminDrawerComponent } from '../../../shared/ui/admin-drawer/admin-drawer.component';
import { AcGridLoaderComponent } from '../../../shared/ui/grid-loader/grid-loader.component';
import { PermissionCatalogItem, RoleDto, RoleFormModel } from './rbac.models';
import { RbacService } from './rbac.service';

const permissions = {
  create: 'Administration.Roles.Create',
  edit: 'Administration.Roles.Edit',
  copy: 'Administration.Roles.Copy',
  assign: 'Administration.Roles.AssignPermissions'
};

interface PermissionGroupView {
  pageName: string;
  pageKey: string;
  items: PermissionCatalogItem[];
}

@Component({
  standalone: true,
  imports: [...AC_KPI_VISIBILITY, CommonModule, FormsModule, AcAdminDrawerComponent, AcGridLoaderComponent],
  template: `
    <section class="rbac-page ac-workspace">
      <header class="page-head ac-workspace-head">
        <div>
          <h1 class="ac-page-title">Roles &amp; permissions</h1>
        </div>
        <div class="page-actions"><ac-kpi-toggle />
          @if (can(permissions.create)) {
            <button class="ac-btn ac-btn-primary" type="button" (click)="startCreate()">
              <span class="material-symbols-rounded">add</span>
              {{ t('Administration.Rbac.Actions.NewRole') }}
            </button>
          }
        </div>
      </header>

      <section acKpiRegion class="stat-grid ac-compact-kpis" tabindex="0" aria-label="Summary indicators" role="region">
        <article class="stat-card">
          <span class="material-symbols-rounded">admin_panel_settings</span>
          <div>
            <strong>{{ roles().length }}</strong>
            <p>Total roles</p>
          </div>
        </article>
        <article class="stat-card">
          <span class="material-symbols-rounded">check_circle</span>
          <div>
            <strong>{{ activeRoleCount() }}</strong>
            <p>Active roles</p>
          </div>
        </article>
        <article class="stat-card">
          <span class="material-symbols-rounded">rule</span>
          <div>
            <strong>{{ assignedPermissionCount() }}</strong>
            <p>Assigned permissions</p>
          </div>
        </article>
        <article class="stat-card">
          <span class="material-symbols-rounded">groups</span>
          <div>
            <strong>{{ assignedUserCount() }}</strong>
            <p>Users mapped</p>
          </div>
        </article>
      </section>

      <section class="toolbar">
        <label>
          <span>{{ t('Administration.Rbac.Filter.SearchRoles') }}</span>
          <input name="searchText" [(ngModel)]="searchText" (keyup.enter)="loadRoles()" />
        </label>
        <button class="icon-btn" type="button" (click)="loadRoles()" [attr.title]="t('Common.Actions.Updating')">
          <span class="material-symbols-rounded">search</span>
        </button>
        <button class="icon-btn" type="button" (click)="loadRoles()" [attr.title]="t('Administration.Rbac.Actions.Refresh')">
          <span class="material-symbols-rounded">refresh</span>
        </button>
      </section>

      @if (initialLoading() || loading()) {
        <ac-grid-loader title="Loading roles..." message="Preparing role and permission records." />
      }

      <section class="content-grid ac-admin-layout table-card" [class.drawer-open]="editorOpen()">
        <div class="table-wrap" role="region" aria-label="Roles" tabindex="0">
          <table class="ac-table">
            <thead>
              <tr>
                <th>{{ t('Administration.Rbac.Columns.Role') }}</th>
                <th>{{ t('Administration.Rbac.Columns.Permissions') }}</th>
                <th>{{ t('Administration.Rbac.Columns.Users') }}</th>
                <th>{{ t('Administration.UserManagement.Columns.Status') }}</th>
                <th>{{ t('Administration.UserManagement.Columns.Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (role of roles(); track role.roleCode) {
                <tr [class.selected]="form.roleCode === role.roleCode">
                  <td>
                    <button class="role-link" type="button" (click)="startEdit(role)">
                      <strong>{{ t(role.roleNameKey) }}</strong>
                      <span>{{ role.roleCode }}</span>
                    </button>
                  </td>
                  <td>
                    <span class="count-pill">{{ role.permissionCount }}</span>
                  </td>
                  <td>
                    <span class="count-pill muted">{{ role.userCount }}</span>
                  </td>
                  <td>
                    <span class="status" [class.inactive]="!role.isActive">
                      {{ t(role.isActive ? 'Administration.UserManagement.Status.Active' : 'Administration.UserManagement.Status.Inactive') }}
                    </span>
                  </td>
                  <td>
                    <div class="row-actions">
                      @if (can(permissions.edit)) {
                        <button class="icon-btn" type="button" (click)="startEdit(role)" [attr.title]="t('Administration.UserManagement.Actions.Edit')">
                          <span class="material-symbols-rounded">edit</span>
                        </button>
                      }
                      @if (can(permissions.copy)) {
                        <button class="icon-btn" type="button" (click)="copyFrom(role)" [attr.title]="t('Administration.Rbac.Actions.CopyRole')">
                          <span class="material-symbols-rounded">content_copy</span>
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty">{{ t('Administration.Rbac.Empty.Roles') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (editorOpen()) {
        <ac-admin-drawer
          [open]="editorOpen()"
          [busy]="saving()"
          icon="admin_panel_settings"
          [eyebrow]="t(form.rowVersion ? 'Administration.Rbac.Form.EditRole' : 'Administration.Rbac.Form.CreateRole')"
          [title]="form.roleCode || t('Administration.Rbac.Actions.NewRole')"
          (closed)="closeEditor()">
            <span drawer-summary class="ac-admin-pill"><span class="material-symbols-rounded">key</span>{{ form.roleCode || 'NEW_ROLE' }}</span>
            <span drawer-summary class="ac-admin-pill"><span class="material-symbols-rounded">rule</span>{{ form.permissionCodes.length }} permissions</span>
            @if (form.isActive) {
              <span drawer-summary class="ac-admin-pill featured"><span class="material-symbols-rounded">check_circle</span>{{ t('Administration.UserManagement.Status.Active') }}</span>
            }
          <div drawer-body class="ac-admin-drawer-content">
            @if (errorKey()) {
              <p class="error">{{ t(errorKey()!) }}</p>
            }
            <form id="role-editor-form" (ngSubmit)="saveRole()">
              <section class="ac-admin-form-section">
                <div class="ac-admin-section-title"><span class="material-symbols-rounded">badge</span><h3>Role details</h3></div>
                <div class="ac-admin-form-grid">
                  <label><span>Role name *</span><input name="roleNameKey" [(ngModel)]="form.roleNameKey" required placeholder="e.g. Reception Supervisor" /></label>
                  <label><span>Role code *</span><input name="roleCode" [(ngModel)]="form.roleCode" [disabled]="!!form.rowVersion" required placeholder="e.g. RECEPTION_SUPERVISOR" /></label>
                  <label class="ac-admin-wide"><span>Description</span><textarea name="roleDescriptionKey" [(ngModel)]="form.roleDescriptionKey" rows="3" placeholder="Who should use this role and their responsibilities"></textarea></label>
                  <label class="ac-admin-switch-row"><input type="checkbox" name="isActive" [(ngModel)]="form.isActive" /><span>{{ t('Administration.Rbac.Form.Active') }}</span></label>
                </div>
              </section>
              <section class="ac-admin-form-section">
                <div class="ac-admin-section-title"><span class="material-symbols-rounded">rule</span><h3>{{ t('Administration.Rbac.Actions.AssignPermissions') }}</h3></div>
                <p class="ac-admin-help">Choose the actions this role may perform. Branch assignments control which records staff can access.</p>
                <label><span>Find a module or action</span><input name="permissionSearch" [(ngModel)]="permissionSearch" placeholder="e.g. OPD, billing, view" /></label>
                @if (catalogLoading()) {
                  <p role="status">Loading permissions…</p>
                } @else if (catalogError()) {
                  <p role="alert">Permissions couldn’t load. <button class="ac-btn ac-btn-secondary" type="button" (click)="loadCatalog()">Retry</button></p>
                } @else {
                <div class="permission-groups" role="group" [attr.aria-label]="t('Administration.Rbac.Actions.AssignPermissions')">
                  @for (group of permissionGroups(); track group.pageKey) {
                    <section class="permission-group">
                      <header>
                        <strong>{{ group.pageName }}</strong>
                        <span>{{ group.items.length }} permissions</span>
                      </header>
                      @for (item of group.items; track item.permissionCode) {
                        <label class="permission-row">
                          <input type="checkbox" [name]="'perm_' + item.permissionCode" [checked]="hasPermission(item.permissionCode)" [disabled]="!canChangePermissions()" (change)="togglePermission(item.permissionCode)" />
                          <span>
                            <strong>{{ group.pageName }}</strong>
                            <small>{{ permissionActionLabel(item) }}</small>
                          </span>
                        </label>
                      }
                    </section>
                  } @empty {
                    <p class="empty compact">{{ t('Administration.Rbac.Empty.Matrix') }}</p>
                  }
                </div>
                }
                @if (canChangePermissions()) {
                  <p class="ac-admin-help" role="status">{{ permissionChangeSummary() }}</p>
                }
              </section>
            </form>
          </div>
            <button drawer-actions class="ac-btn ac-btn-secondary" type="button" (click)="closeEditor()">{{ t('Common.Actions.Cancel') }}</button>
            <button drawer-actions class="ac-btn ac-btn-primary" type="submit" form="role-editor-form" [disabled]="saving() || (!can(permissions.create) && !can(permissions.edit))">
              <span class="material-symbols-rounded">save</span>
              {{ form.rowVersion ? 'Update role' : t('Administration.Rbac.Actions.SaveRole') }}
            </button>
        </ac-admin-drawer>
        }
      </section>
    </section>
  `,
  styles: `
    .rbac-page { display: flex; flex-direction: column; gap: 16px; }
    .page-head, .toolbar, .content-grid, .row-actions, .form-actions, .page-actions { display: flex; gap: 12px; }
    .page-head { align-items: flex-start; justify-content: space-between; }
    .page-actions { align-items: center; justify-content: flex-end; flex-wrap: wrap; margin-left: auto; }
    .page-head p { margin: 4px 0 0; color: var(--ac-muted); font-size: 13px; }
    .stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
    .stat-card {
      min-height: 86px;
      display: grid;
      grid-template-columns: 42px minmax(0, 1fr);
      align-items: center;
      gap: 12px;
      padding: 14px;
      border: 1px solid var(--ac-border);
      border-radius: 8px;
      background: var(--ac-surface);
      box-shadow: var(--ac-sh-sm);
    }
    .stat-card > .material-symbols-rounded {
      width: 42px;
      height: 42px;
      display: grid;
      place-items: center;
      border-radius: 8px;
      background: var(--ac-primary-light);
      color: var(--ac-primary);
      font-size: 22px;
    }
    .stat-card strong { display: block; font-size: 22px; line-height: 1.1; color: var(--ac-text); }
    .stat-card p { margin: 4px 0 0; color: var(--ac-muted); font-size: 12px; font-weight: 800; }
    .toolbar { display: grid; grid-template-columns: minmax(240px, 1fr) 44px 44px; align-items: end; padding: 14px; border: 1px solid var(--ac-border); background: var(--ac-surface); border-radius: 8px; box-shadow: var(--ac-sh-sm); }
    .toolbar label { min-width: 0; }
    .toolbar label span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    label { display: flex; flex-direction: column; gap: 6px; color: var(--ac-text-2); font-size: 12px; font-weight: 700; }
    input, select { height: 38px; border: 1px solid var(--ac-border); border-radius: 8px; padding: 0 10px; background: var(--ac-surface); color: var(--ac-text); font: inherit; }
    input:focus, select:focus { outline: none; border-color: var(--ac-primary); box-shadow: 0 0 0 3px rgba(37,99,235,.1); }
    .content-grid { align-items: stretch; flex-direction: column; overflow: hidden; position: relative; min-height: clamp(300px, 38vh, 520px); border: 1px solid var(--ac-border); background: var(--ac-surface); border-radius: var(--ac-r); box-shadow: var(--ac-sh-sm); }
    .table-wrap { flex: 1 1 auto; min-height: 0; overflow: auto; background: var(--ac-surface); }
    table { width: 100%; border-collapse: collapse; min-width: 880px; }
    th, td { padding: 8px 16px; border-bottom: 1px solid var(--ac-border); text-align: left; font-size: 12.5px; vertical-align: middle; }
    th { height: 38px; color: var(--ac-muted); font-size: 11px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; background: var(--ac-surface-2); white-space: nowrap; }
    tbody tr { height: 54px; }
    tr.selected td { background: var(--ac-primary-light); }
    .role-link { border: 0; background: transparent; padding: 0; display: flex; flex-direction: column; gap: 3px; color: var(--ac-text); text-align: left; cursor: pointer; }
    .role-link strong { font-size: 12.5px; line-height: 1.2; }
    .role-link span { color: var(--ac-muted); font-size: 11.5px; line-height: 1.2; }
    .parent-pill, .count-pill {
      min-height: 24px;
      display: inline-flex;
      align-items: center;
      padding: 3px 8px;
      border-radius: 7px;
      background: rgba(15,118,110,.1);
      color: #0f766e;
      font-size: 11px;
      font-weight: 800;
    }
    .parent-pill { background: rgba(100,116,139,.1); color: var(--ac-muted); }
    .count-pill.muted { background: rgba(37,99,235,.09); color: var(--ac-primary); }
    .status { display: inline-flex; align-items: center; min-height: 22px; padding: 2px 8px; border-radius: 999px; background: rgba(22,163,74,.1); color: #15803d; font-size: 11px; font-weight: 800; line-height: 1.2; }
    .status.inactive { background: rgba(100,116,139,.12); color: var(--ac-muted); }
    .row-actions { gap: 8px; align-items: center; }
    .row-actions .icon-btn { width: 30px; height: 30px; border-radius: 7px; }
    .icon-btn { width: 34px; height: 34px; border: 1px solid var(--ac-border); border-radius: 8px; background: var(--ac-surface); color: var(--ac-text-2); cursor: pointer; display: inline-grid; place-items: center; }
    .icon-btn .material-symbols-rounded, .ac-btn .material-symbols-rounded { font-size: 17px; }
    .icon-btn:hover { border-color: var(--ac-primary); color: var(--ac-primary); }
    .editor { width: min(420px, 100%); flex: 0 0 420px; border: 1px solid var(--ac-border); background: var(--ac-surface); border-radius: 8px; padding: 16px; }
    .editor h2 { margin: 0 0 14px; font-size: 16px; }
    form { display: flex; flex-direction: column; gap: 12px; }
    fieldset { max-height: 280px; overflow: auto; border: 1px solid var(--ac-border); border-radius: 8px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
    legend { padding: 0 4px; color: var(--ac-text-2); font-size: 12px; font-weight: 800; }
    .permission-groups { max-height: 360px; overflow: auto; border: 1px solid var(--ac-border); border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 10px; background: var(--ac-surface); }
    .permission-group { display: flex; flex-direction: column; gap: 6px; }
    .permission-group header { position: sticky; top: -8px; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 6px; background: var(--ac-surface); border-bottom: 1px solid var(--ac-border); }
    .permission-group header strong { font-size: 13px; color: var(--ac-text); }
    .permission-group header span { font-size: 11px; color: var(--ac-muted); font-weight: 800; }
    .permission-row { display: grid; grid-template-columns: 18px minmax(0, 1fr); align-items: center; gap: 10px; min-height: 42px; padding: 7px 10px; border: 1px solid var(--ac-border); border-radius: 8px; background: var(--ac-surface-2); cursor: pointer; }
    .permission-row input { width: 18px; height: 18px; }
    .permission-row span { min-width: 0; display: flex; align-items: baseline; gap: 8px; }
    .permission-row span strong { flex: 0 0 auto; color: var(--ac-text); font-size: 12px; font-weight: 800; }
    .permission-row span small { min-width: 0; color: var(--ac-muted); font-size: 12px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .permission-row:hover { border-color: color-mix(in srgb, var(--ac-primary) 48%, var(--ac-border)); background: color-mix(in srgb, var(--ac-primary) 5%, var(--ac-surface)); }
    .empty.compact { padding: 12px; margin: 0; font-size: 12px; }
    .check-row { flex-direction: row; align-items: center; font-weight: 600; color: var(--ac-text-2); }
    .check-row input { width: 16px; height: 16px; }
    .form-actions { justify-content: flex-end; }
    .error { margin: 0; padding: 10px 12px; border-radius: 8px; background: var(--ac-error-light); color: var(--ac-error); font-size: 13px; }
    .empty { text-align: center; color: var(--ac-muted); padding: 32px; }
    @media (max-width: 1280px) { .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 720px) { .page-head, .page-actions { flex-direction: column; align-items: stretch; } .toolbar, .stat-grid { grid-template-columns: 1fr; } .page-actions { width: 100%; margin-left: 0; } table { min-width: 760px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoleManagementPageComponent implements OnInit {
  protected readonly permissions = permissions;
  private readonly service = inject(RbacService);
  private readonly i18n = inject(I18nService);
  private readonly authStore = inject(AuthStore);
  private readonly toast = inject(ToastService);

  protected searchText = '';
  protected permissionSearch = '';
  protected parentRoleCode = '';
  protected readonly roles = signal<RoleDto[]>([]);
  protected readonly catalog = signal<PermissionCatalogItem[]>([]);
  protected readonly catalogLoading = signal(false);
  protected readonly catalogError = signal(false);
  private catalogLoaded = false;
  protected readonly initialLoading = signal(true);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorKey = signal<string | null>(null);
  protected readonly editorOpen = signal(false);
  protected readonly activeRoleCount = computed(() => this.roles().filter(role => role.isActive).length);
  protected readonly assignedPermissionCount = computed(() => this.roles().reduce((total, role) => total + role.permissionCount, 0));
  protected readonly assignedUserCount = computed(() => this.roles().reduce((total, role) => total + role.userCount, 0));
  protected form = emptyForm();
  private originalParentRoleCode = '';
  private originalPermissionCodes: string[] = [];

  async ngOnInit(): Promise<void> {
    this.initialLoading.set(true);
    try {
      await this.loadRoles();
    } finally {
      this.initialLoading.set(false);
    }
  }

  protected t(key: string): string {
    return this.i18n.translate(key);
  }

  protected can(permissionCode: string): boolean {
    return this.authStore.hasPermission(permissionCode);
  }

  protected parentRoleOptions() {
    return [
      { label: '', value: '' },
      ...this.roles()
        .filter(role => role.roleCode !== this.form.roleCode)
        .map(role => ({ label: this.t(role.roleNameKey), value: role.roleCode }))
        .sort((left, right) => left.label.localeCompare(right.label))
    ];
  }

  protected permissionGroups(): PermissionGroupView[] {
    const search = this.permissionSearch.trim().toLowerCase();
    const groups = new Map<string, PermissionGroupView>();
    for (const item of this.catalog()) {
      const pageName = permissionPageLabel(item);
      const actionLabel = this.permissionActionLabel(item);
      const searchable = `${pageName} ${actionLabel} ${item.permissionCode}`.toLowerCase();
      if (search && !searchable.includes(search)) {
        continue;
      }

      const pageKey = pageName.toLowerCase();
      const group = groups.get(pageKey) ?? { pageName, pageKey, items: [] };
      group.items.push(item);
      groups.set(pageKey, group);
    }

    return Array.from(groups.values())
      .map(group => ({
        ...group,
        items: group.items.sort((left, right) =>
          actionSortValue(left).localeCompare(actionSortValue(right))
          || left.permissionCode.localeCompare(right.permissionCode))
      }))
      .sort((left, right) => left.pageName.localeCompare(right.pageName));
  }

  protected permissionActionLabel(item: PermissionCatalogItem): string {
    const parts = item.permissionCode.split('.');
    const permissionAction = parts[parts.length - 1] || item.permissionCode;
    const action = permissionAction || item.actionCode?.trim() || item.permissionCode;
    const mapped = permissionActionOverrides[action.toLowerCase()];
    return mapped ?? humanizeToken(action);
  }

  protected filteredCatalog(): PermissionCatalogItem[] {
    const search = this.permissionSearch.trim().toLowerCase();
    return search
      ? this.catalog().filter(item => `${item.permissionCode} ${permissionPageLabel(item)} ${this.permissionActionLabel(item)}`.toLowerCase().includes(search))
      : this.catalog();
  }

  protected startCreate(): void {
    this.form = emptyForm();
    this.parentRoleCode = '';
    this.originalParentRoleCode = '';
    this.originalPermissionCodes = [];
    this.errorKey.set(null);
    this.permissionSearch = '';
    this.editorOpen.set(true);
    void this.loadCatalog();
  }

  protected async loadRoles(): Promise<void> {
    this.loading.set(true);
    try {
      const response = await this.service.getRoles({ searchText: this.searchText.trim() });
      if (response.success && response.data) {
        this.roles.set(response.data);
        return;
      }

      this.errorKey.set(response.message);
    } finally {
      this.loading.set(false);
    }
  }

  protected async loadCatalog(): Promise<void> {
    if (this.catalogLoaded || this.catalogLoading()) return;
    this.catalogLoading.set(true);
    this.catalogError.set(false);
    try {
      const response = await this.service.getPermissionCatalog();
      if (response.success && response.data) {
        this.catalog.set(response.data);
        this.catalogLoaded = true;
      } else {
        this.catalogError.set(true);
      }
    } catch {
      this.catalogError.set(true);
    } finally {
      this.catalogLoading.set(false);
    }
  }

  protected permissionChangeSummary(): string {
    const current = this.form.permissionCodes;
    const added = current.filter(code => !this.originalPermissionCodes.includes(code)).length;
    const removed = this.originalPermissionCodes.filter(code => !current.includes(code)).length;
    return added || removed ? 'Permissions: ' + added + ' added, ' + removed + ' removed' : '';
  }

  protected async startEdit(role: RoleDto): Promise<void> {
    const response = await this.service.getRole(role.roleCode);
    const detail = response.data ?? role;
    this.form = {
      roleCode: detail.roleCode,
      roleNameKey: detail.roleNameKey,
      roleDescriptionKey: detail.roleDescriptionKey ?? '',
      sortOrder: detail.sortOrder,
      isActive: detail.isActive,
      rowVersion: detail.rowVersion,
      permissionCodes: [...detail.permissionCodes]
    };
    this.parentRoleCode = detail.parentRoleCode ?? '';
    this.originalParentRoleCode = this.parentRoleCode;
    this.originalPermissionCodes = [...detail.permissionCodes].sort();
    this.errorKey.set(null);
    this.editorOpen.set(true);
    void this.loadCatalog();
  }

  protected closeEditor(): void {
    if (this.saving()) return;
    this.form = emptyForm();
    this.parentRoleCode = '';
    this.originalParentRoleCode = '';
    this.originalPermissionCodes = [];
    this.permissionSearch = '';
    this.errorKey.set(null);
    this.editorOpen.set(false);
  }

  protected hasPermission(permissionCode: string): boolean {
    return this.form.permissionCodes.includes(permissionCode);
  }

  protected togglePermission(permissionCode: string): void {
    if (!this.canChangePermissions()) return;
    this.form.permissionCodes = this.hasPermission(permissionCode)
      ? this.form.permissionCodes.filter(code => code !== permissionCode)
      : [...this.form.permissionCodes, permissionCode].sort();
  }

  protected canChangePermissions(): boolean {
    return this.can(this.form.rowVersion ? permissions.assign : permissions.create);
  }

  protected async saveRole(): Promise<void> {
    this.saving.set(true);
    this.errorKey.set(null);

    try {
      const isUpdate = !!this.form.rowVersion;
      let response = isUpdate
        ? await this.service.updateRole(this.form)
        : await this.service.createRole(this.form);
      if (!this.applySaveResponse(response)) {
        return;
      }

      let savedRole = response.data;
      if (isUpdate && this.permissionsChanged()) {
        response = await this.service.assignPermissions(savedRole.roleCode, this.form.permissionCodes);
        if (!this.applySaveResponse(response)) {
          return;
        }

        savedRole = response.data;
      }

      if (this.parentChanged(savedRole)) {
        const parentResponse = await this.service.setRoleParent(savedRole.roleCode, this.parentRoleCode || null);
        if (!parentResponse.success) {
          this.errorKey.set(parentResponse.message);
          this.toast.error(this.t(parentResponse.message));
          return;
        }
      }

      this.toast.success(this.t(isUpdate ? 'Administration.Rbac.Messages.RoleUpdated' : 'Administration.Rbac.Messages.RoleCreated'));
      await this.loadRoles();
      this.editorOpen.set(false);
    } finally {
      this.saving.set(false);
    }
  }

  protected async copyFrom(role: RoleDto): Promise<void> {
    const response = await this.service.getRole(role.roleCode);
    const detail = response.data ?? role;
    this.form = {
      roleCode: `${role.roleCode}_COPY`,
      roleNameKey: `${role.roleNameKey}.Copy`,
      roleDescriptionKey: role.roleDescriptionKey ?? '',
      sortOrder: role.sortOrder + 1,
      isActive: true,
      rowVersion: '',
      permissionCodes: [...detail.permissionCodes]
    };
    this.parentRoleCode = detail.parentRoleCode ?? '';
    this.originalParentRoleCode = this.parentRoleCode;
    this.originalPermissionCodes = [...detail.permissionCodes].sort();
    this.errorKey.set(null);
    this.editorOpen.set(true);
    void this.loadCatalog();
  }

  private applySaveResponse(response: { success: boolean; message: string; data: RoleDto | null }): response is { success: true; message: string; data: RoleDto } {
    if (!response.success || !response.data) {
      this.errorKey.set(response.message);
      this.toast.error(this.t(response.message));
      return false;
    }

    return true;
  }

  private permissionsChanged(): boolean {
    return [...this.form.permissionCodes].sort().join('|') !== this.originalPermissionCodes.join('|');
  }

  private parentChanged(role: RoleDto): boolean {
    return this.can(permissions.edit)
      && role.roleCode !== this.parentRoleCode
      && Boolean(this.parentRoleCode || this.originalParentRoleCode)
      && this.parentRoleCode !== this.originalParentRoleCode;
  }
}

function emptyForm(): RoleFormModel {
  return {
    roleCode: '',
    roleNameKey: '',
    roleDescriptionKey: '',
    sortOrder: 0,
    isActive: true,
    rowVersion: '',
    permissionCodes: []
  };
}

const permissionPageOverrides: Record<string, string> = {
  Administration: 'Administration',
  Hospital: 'Hospital Profile',
  Branch: 'Branches',
  Branches: 'Branches',
  UserManagement: 'User Management',
  Users: 'Users',
  Roles: 'Roles',
  Permissions: 'Permissions',
  Menus: 'Menus',
  DataPermissions: 'Data Permissions',
  Department: 'Departments',
  Departments: 'Departments',
  Designation: 'Designations',
  Designations: 'Designations',
  SystemConfiguration: 'System Configuration',
  Dashboard: 'Dashboard',
  Reports: 'Reports & Insights',
  Doctors: 'Doctors',
  Patients: 'Patients',
  Appointments: 'Appointments',
  Opd: 'OPD',
  Ipd: 'IPD',
  Laboratory: 'Laboratory',
  Pharmacy: 'Pharmacy',
  Billing: 'Billing',
  Inventory: 'Inventory'
};

const permissionActionOverrides: Record<string, string> = {
  assignpermissions: 'Assign permissions',
  assignroles: 'Assign roles',
  resetpassword: 'Reset password',
  viewaudit: 'View audit',
  setdefault: 'Set default'
};

const permissionActionOrder = [
  'view',
  'create',
  'edit',
  'manage',
  'configure',
  'assignroles',
  'assignpermissions',
  'branding',
  'settings',
  'subscription',
  'copy',
  'import',
  'export',
  'activate',
  'deactivate',
  'unlock',
  'resetpassword',
  'viewaudit',
  'delete'
];

function permissionPageLabel(item: PermissionCatalogItem): string {
  const parts = item.permissionCode.split('.').filter(Boolean);
  const pageToken = parts.length >= 3
    ? parts[1]
    : item.menuCode || item.groupCode || item.categoryCode || item.permissionCode;

  return permissionPageOverrides[pageToken] ?? humanizeToken(pageToken);
}

function actionSortValue(item: PermissionCatalogItem): string {
  const parts = item.permissionCode.split('.');
  const action = (parts[parts.length - 1] || item.actionCode || item.permissionCode).toLowerCase();
  const index = permissionActionOrder.indexOf(action);
  return `${index === -1 ? 999 : index}`.padStart(3, '0');
}

function humanizeToken(value: string): string {
  return value
    .replace(/^Permission\./, '')
    .replace(/^Navigation\./, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\./g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, character => character.toUpperCase());
}
