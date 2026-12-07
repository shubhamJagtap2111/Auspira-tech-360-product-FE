import { CdkMenuModule } from '@angular/cdk/menu';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthStore } from '../../../core/auth/auth.store';
import { BranchContextService } from '../../../core/context/branch-context.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { DialogService } from '../../../shared/ui/dialog/dialog.service';
import { AcDropdownComponent } from '../../../shared/ui/dropdown/dropdown.component';
import { AcAdminDrawerComponent } from '../../../shared/ui/admin-drawer/admin-drawer.component';
import { AcPaginationComponent } from '../../../shared/ui/pagination/pagination.component';
import { AcGridLoaderComponent } from '../../../shared/ui/grid-loader/grid-loader.component';
import { AssignableRole, ManagedUser, UserAuditHistoryItem, UserFormModel, UserLanguageOption, UserTimeZoneOption } from './user-management.models';
import { UserManagementService } from './user-management.service';
import { OrganizationManagementService } from '../organization/organization-management.service';
import { Department } from '../organization/organization-management.models';

const permissions = {
  create: 'Administration.UserManagement.Create',
  edit: 'Administration.UserManagement.Edit',
  delete: 'Administration.UserManagement.Delete',
  activate: 'Administration.UserManagement.Activate',
  unlock: 'Administration.UserManagement.Unlock',
  assignRoles: 'Administration.UserManagement.AssignRoles',
  resetPassword: 'Administration.UserManagement.ResetPassword',
  uploadProfileImage: 'Administration.UserManagement.UploadProfileImage',
  export: 'Administration.UserManagement.Export',
  import: 'Administration.UserManagement.Import',
  viewAudit: 'Administration.UserManagement.ViewAudit'
};

const defaultResetPassword = 'Reset@123';

@Component({
  standalone: true,
  imports: [CommonModule, CdkMenuModule, FormsModule, AcDropdownComponent, AcAdminDrawerComponent, AcPaginationComponent, AcGridLoaderComponent],
  template: `
    <section class="user-page ac-workspace">
      <header class="page-head ac-workspace-head">
        <div>
          <h1 class="ac-page-title">Users</h1>
        </div>
        <div class="page-actions">
          @if (can(permissions.create)) {
            <button class="ac-btn ac-btn-primary" type="button" (click)="startCreate()">
              <span class="material-symbols-rounded">person_add</span>
              Add user
            </button>
          }
          @if (can(permissions.export)) {
            <button class="ac-btn ac-btn-secondary" type="button" (click)="exportUsers()">
              <span class="material-symbols-rounded">download</span>
              {{ t('Administration.UserManagement.Actions.Export') }}
            </button>
          }
        </div>
      </header>

      <section class="toolbar">
        <label>
          <span>{{ t('Administration.UserManagement.Search.Placeholder') }}</span>
          <input name="searchText" [(ngModel)]="searchText" (keyup.enter)="loadUsers(1)" />
        </label>
        <label>
          <span>{{ t('Administration.UserManagement.Filter.Status') }}</span>
          <ac-dropdown name="status" [(ngModel)]="statusFilter" [options]="statusOptions()" (selectionChange)="loadUsers(1)" />
        </label>
        <label>
          <span>{{ t('Administration.UserManagement.Columns.Branch') }}</span>
          <ac-dropdown name="branchFilter" [(ngModel)]="branchFilter" [options]="branchOptions(true)" (selectionChange)="loadUsers(1)" />
        </label>
        <button class="icon-btn" type="button" (click)="loadUsers(1)" aria-label="Search users">
          <span class="material-symbols-rounded">search</span>
        </button>
      </section>

      <details class="secondary-filters">
        <summary>More filters</summary>
        <div class="toolbar">
          <label>
            <span>{{ t('Administration.UserManagement.Filter.Role') }}</span>
            <ac-dropdown name="roleCode" [(ngModel)]="roleCode" [options]="roleFilterOptions()" (selectionChange)="loadUsers(1)" />
          </label>
          <label>
            <span>{{ t('Administration.UserManagement.Columns.Department') }}</span>
            <ac-dropdown name="departmentFilter" [(ngModel)]="departmentFilter" [options]="departmentFilterOptions()" (selectionChange)="loadUsers(1)" />
          </label>
        </div>
      </details>

      @if (initialLoading() || loading()) {
        <ac-grid-loader title="Loading users..." message="Preparing administration user records." />
      }

      <section class="content-grid ac-admin-layout table-card" [class.drawer-open]="editorOpen()">
        <div class="table-wrap" role="region" aria-label="Users" tabindex="0">
          <table class="ac-table">
            <thead>
              <tr>
                <th>{{ t('Administration.UserManagement.Columns.Name') }}</th>
                <th>{{ t('Administration.UserManagement.Columns.Roles') }}</th>
                <th>{{ t('Administration.UserManagement.Columns.Status') }}</th>
                <th>{{ t('Administration.UserManagement.Columns.Branch') }}</th>
                <th>{{ t('Administration.UserManagement.Columns.Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (user of users(); track user.userGuid) {
                <tr [class.selected]="selectedUser()?.userGuid === user.userGuid">
                  <td>
                    <button class="user-link" type="button" (click)="selectUser(user)">
                      <strong>{{ user.fullName }}</strong>
                      <span>{{ user.email }}</span>
                    </button>
                  </td>
                  <td>
                    <div class="role-list">
                      @for (role of user.roleCodes; track role) {
                        <span>{{ roleName(role) }}</span>
                      }
                    </div>
                  </td>
                  <td>
                    <span class="status" [class.inactive]="!user.isActive" [class.locked]="isLocked(user)">
                      {{ statusLabel(user) }}
                    </span>
                  </td>
                  <td>
                    {{ user.branchNameKey || user.branchCode || 'Not assigned' }}
                    @if (user.departmentNameKey) { <small class="user-detail">{{ user.departmentNameKey }}</small> }
                  </td>
                  <td>
                    <div class="row-actions">
                      @if (can(permissions.edit)) {
                        <button class="icon-btn" type="button" (click)="startEdit(user)" [attr.title]="t('Administration.UserManagement.Actions.Edit')">
                          <span class="material-symbols-rounded">edit</span>
                        </button>
                      }
                      @if (can(permissions.activate) || (can(permissions.unlock) && isLocked(user)) || can(permissions.resetPassword) || can(permissions.viewAudit) || can(permissions.delete)) {
                        <button class="icon-btn" type="button" [cdkMenuTriggerFor]="userActions" [attr.aria-label]="'More actions for ' + user.fullName"><span class="material-symbols-rounded" aria-hidden="true">more_horiz</span></button>
                        <ng-template #userActions>
                          <div cdkMenu class="user-actions-menu">
                            @if (can(permissions.activate)) {
                              <button cdkMenuItem class="ac-btn ac-btn-ghost" type="button" (click)="toggleStatus(user)"><span class="material-symbols-rounded" aria-hidden="true">{{ user.isActive ? 'block' : 'check_circle' }}</span>{{ t(user.isActive ? 'Administration.UserManagement.Actions.Deactivate' : 'Administration.UserManagement.Actions.Activate') }}
                              </button>
                            }
                            @if (can(permissions.unlock) && isLocked(user)) {
                              <button cdkMenuItem class="ac-btn ac-btn-ghost" type="button" (click)="unlock(user)"><span class="material-symbols-rounded" aria-hidden="true">lock_open</span>{{ t('Administration.UserManagement.Actions.Unlock') }}
                              </button>
                            }
                            @if (can(permissions.resetPassword)) {
                              <button cdkMenuItem class="ac-btn ac-btn-ghost" type="button" (click)="resetPassword(user)"><span class="material-symbols-rounded" aria-hidden="true">key</span>{{ t('Administration.UserManagement.Actions.ResetPassword') }}
                              </button>
                            }
                            @if (can(permissions.viewAudit)) {
                              <button cdkMenuItem class="ac-btn ac-btn-ghost" type="button" (click)="loadAudit(user)"><span class="material-symbols-rounded" aria-hidden="true">history</span>{{ t('Administration.UserManagement.Actions.ViewAudit') }}
                              </button>
                            }
                            @if (can(permissions.delete)) {
                              <button cdkMenuItem class="ac-btn ac-btn-ghost" type="button" (click)="deleteUser(user)" [disabled]="!!deletingUserGuid()"><span class="material-symbols-rounded" aria-hidden="true">{{ deletingUserGuid() === user.userGuid ? 'hourglass_top' : 'delete' }}</span>{{ t('Administration.UserManagement.Actions.Delete') }}
                              </button>
                            }
                          </div>
                        </ng-template>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty">{{ t('Administration.UserManagement.Empty') }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <ac-pagination
          [pageNumber]="pageNumber()"
          [pageSize]="pageSize()"
          [totalCount]="totalCount()"
          itemLabel="users"
          (pageChange)="loadUsers($event)"
          (pageSizeChange)="changePageSize($event)" />

        @if (editorOpen()) {
        <ac-admin-drawer
          [open]="editorOpen()"
          [busy]="saving()"
          icon="manage_accounts"
          [eyebrow]="editingUserGuid() ? t('Administration.UserManagement.Actions.Edit') : t('Administration.UserManagement.Actions.New')"
          [title]="form.fullName || t(editingUserGuid() ? 'Administration.UserManagement.Form.EditTitle' : 'Administration.UserManagement.Form.CreateTitle')"
          (closed)="closeEditor()">
            <span drawer-summary class="ac-admin-pill"><span class="material-symbols-rounded">mail</span>{{ form.email || 'New account' }}</span>
            @if (selectedUser()?.lastLoginDate; as lastLogin) {
              <span drawer-summary class="ac-admin-pill">Last sign-in: {{ lastLogin | date:'short' }}</span>
            }
            <span drawer-summary class="ac-admin-pill"><span class="material-symbols-rounded">badge</span>{{ form.roleCodes.length || 0 }} roles</span>
            @if (form.isEmailVerified) {
              <span drawer-summary class="ac-admin-pill featured"><span class="material-symbols-rounded">verified</span>{{ t('Administration.UserManagement.Form.EmailVerified') }}</span>
            }
          <div drawer-body class="ac-admin-drawer-content">
            <header>
              <h2>{{ t(editingUserGuid() ? 'Administration.UserManagement.Form.EditTitle' : 'Administration.UserManagement.Form.CreateTitle') }}</h2>
            </header>

            @if (errorKey()) {
              <p class="error">{{ t(errorKey()!) }}</p>
            }

            <form id="user-editor-form" (ngSubmit)="saveUser()">
              <section class="ac-admin-form-section">
                <div class="ac-admin-section-title"><span class="material-symbols-rounded">person</span><h3>Staff account</h3></div>
                <p class="ac-admin-help">Use the staff member's work email for sign-in. Fields marked * are required.</p>
                <div class="ac-admin-form-grid">
                  <label><span>{{ t('Administration.UserManagement.Form.FullName') }} *</span><input name="fullName" [(ngModel)]="form.fullName" required autocomplete="name" placeholder="e.g. Dr Priya Sharma" /></label>
                  <label><span>{{ t('Administration.UserManagement.Form.Email') }} *</span><input type="email" name="email" [(ngModel)]="form.email" required autocomplete="email" placeholder="name@hospital.com" /></label>
                  <label><span>{{ t('Administration.UserManagement.Form.Mobile') }}</span><input type="tel" inputmode="tel" name="mobileNo" [(ngModel)]="form.mobileNo" autocomplete="tel" placeholder="Mobile number" /></label>
                  @if (!editingUserGuid()) {
                    <label><span>{{ t('Administration.UserManagement.Form.Password') }}</span><input type="password" name="password" [(ngModel)]="form.password" required /></label>
                  }
                  @if (editingUserGuid() && can(permissions.uploadProfileImage)) {
                    <label class="ac-admin-wide profile-upload">
                      <span>{{ t('Administration.UserManagement.Form.ProfileImage') }}</span>
                      <span class="profile-upload-box">
                        <span class="material-symbols-rounded">cloud_upload</span>
                        <span>
                          <strong>{{ selectedUser()?.profileImageFileName || 'Upload profile image' }}</strong>
                          <small>PNG or JPG, up to 2 MB</small>
                        </span>
                        <em>Browse</em>
                      </span>
                      <input class="profile-upload-input" type="file" accept="image/png,image/jpeg" (change)="uploadProfileImage($event)" />
                    </label>
                  }
                  <label class="ac-admin-switch-row"><input type="checkbox" name="isEmailVerified" [(ngModel)]="form.isEmailVerified" /><span>{{ t('Administration.UserManagement.Form.EmailVerified') }}</span></label>
                </div>
              </section>

              <section class="ac-admin-form-section">
                <div class="ac-admin-section-title"><span class="material-symbols-rounded">corporate_fare</span><h3>Branch & department</h3></div>
                <div class="ac-admin-form-grid">
                  <label class="ac-admin-wide"><span>Hospital</span><input [value]="branchContext.hospitalName()" readonly /></label>
                  <label><span>Assigned branch *</span><ac-dropdown name="branchCode" [(ngModel)]="form.branchCode" [options]="branchOptions()" placeholder="Choose branch" (selectionChange)="form.departmentCode = ''" /></label>
                  <label><span>Department</span><ac-dropdown name="departmentCode" [(ngModel)]="form.departmentCode" [options]="departmentOptions()" placeholder="Choose department" /></label>
                  <label><span>{{ t('Administration.UserManagement.Form.Language') }}</span><ac-dropdown name="languageCode" [(ngModel)]="form.languageCode" [options]="languageOptions()" /></label>
                  <label><span>{{ t('Administration.UserManagement.Form.TimeZone') }}</span><ac-dropdown name="timeZoneCode" [(ngModel)]="form.timeZoneCode" [options]="timeZoneOptions()" /></label>
                  <p class="ac-admin-access-note">{{ hasOrganizationRole() ? 'Organisation-wide access: this administrator can view every branch. The assigned branch is their default workspace.' : 'Branch access: this staff member can view and work with data only in the assigned branch.' }}</p>
                </div>
              </section>

              <section class="ac-admin-form-section">
                <div class="ac-admin-section-title"><span class="material-symbols-rounded">admin_panel_settings</span><h3>{{ t('Administration.UserManagement.Form.Roles') }}</h3></div>
                <fieldset class="ac-admin-fieldset">
                  <legend>{{ t('Administration.UserManagement.Form.Roles') }}</legend>
                  @for (role of roles(); track role.roleCode) {
                    <label class="ac-admin-switch-row">
                      <input type="checkbox" [name]="'role_' + role.roleCode" [checked]="hasRole(role.roleCode)" [disabled]="!!editingUserGuid() && !can(permissions.assignRoles)" (change)="toggleRole(role.roleCode)" />
                      <span>{{ roleLabel(role) }}</span>
                    </label>
                  }
                </fieldset>
              </section>
            </form>
          </div>
            <button drawer-actions class="ac-btn ac-btn-secondary" type="button" (click)="closeEditor()">
              {{ t('Administration.UserManagement.Actions.Cancel') }}
            </button>
            <button drawer-actions class="ac-btn ac-btn-primary" type="submit" form="user-editor-form" [disabled]="saving()">
              <span class="material-symbols-rounded">save</span>
              {{ userSaveLabel() }}
            </button>
        </ac-admin-drawer>
        }
      </section>

      @if (auditRows().length > 0) {
        <section class="audit-panel">
          <h2>{{ t('Administration.UserManagement.Actions.ViewAudit') }}</h2>
          @for (audit of auditRows(); track audit.auditTrailId) {
            <div class="audit-row">
              <strong>{{ audit.action }}</strong>
              <span>{{ audit.createdDate | date:'medium' }}</span>
            </div>
          }
        </section>
      }
    </section>
  `,
  styles: `
    .user-page { display: flex; flex-direction: column; gap: 16px; }
    .page-head, .toolbar, .content-grid, .form-actions, .row-actions, .page-actions { display: flex; gap: 12px; }
    .page-head { align-items: flex-start; justify-content: space-between; }
    .page-actions { align-items: center; justify-content: flex-end; flex-wrap: wrap; margin-left: auto; }
    .page-head p { margin: 4px 0 0; color: var(--ac-muted); font-size: 13px; }
    .toolbar { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); align-items: end; padding: 14px; border: 1px solid var(--ac-border); background: var(--ac-surface); border-radius: 8px; box-shadow: var(--ac-sh-sm); }
    .audit-panel { padding: 14px; border: 1px solid var(--ac-border); background: var(--ac-surface); border-radius: 8px; display: flex; gap: 12px; align-items: end; }
    .audit-panel { flex-direction: column; align-items: stretch; }
    .audit-panel h2 { margin: 0; font-size: 16px; }
    .audit-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid var(--ac-border); font-size: 13px; }
    .toolbar label { min-width: 0; }
    .secondary-filters summary { width: fit-content; min-height: 44px; padding: 12px 0; cursor: pointer; color: var(--ac-text-2); }
    .secondary-filters .toolbar { margin-top: 8px; }
    .toolbar label span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    label { display: flex; flex-direction: column; gap: 6px; color: var(--ac-text-2); font-size: 12px; font-weight: 700; }
    input, select { height: 38px; border: 1px solid var(--ac-border); border-radius: 8px; padding: 0 10px; background: var(--ac-surface); color: var(--ac-text); font: inherit; }
    input:focus, select:focus { outline: none; border-color: var(--ac-primary); box-shadow: 0 0 0 3px rgba(37,99,235,.1); }
    .content-grid { align-items: stretch; flex-direction: column; overflow: hidden; position: relative; min-height: clamp(320px, 42vh, 560px); border: 1px solid var(--ac-border); background: var(--ac-surface); border-radius: var(--ac-r); box-shadow: var(--ac-sh-sm); }
    .table-wrap { flex: 1 1 auto; min-height: 0; overflow: auto; background: var(--ac-surface); }
    table { width: 100%; border-collapse: collapse; min-width: 880px; }
    th, td { padding: 8px 16px; border-bottom: 1px solid var(--ac-border); text-align: left; font-size: 12.5px; vertical-align: middle; }
    th { height: 38px; color: var(--ac-muted); font-size: 11px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; background: var(--ac-surface-2); white-space: nowrap; }
    tbody tr { height: 48px; }
    tr.selected td { background: var(--ac-primary-light); }
    .user-link { border: 0; background: transparent; padding: 0; display: flex; flex-direction: column; gap: 1px; color: var(--ac-text); text-align: left; cursor: pointer; }
    .user-link strong { font-size: 12.5px; line-height: 1.2; }
    .user-link span { color: var(--ac-muted); font-size: 11.5px; line-height: 1.2; }
    .role-list { display: flex; gap: 4px; flex-wrap: wrap; }
    .role-list span { padding: 2px 7px; border-radius: 6px; background: rgba(15,118,110,.1); color: #0f766e; font-size: 10.5px; font-weight: 700; line-height: 1.35; }
    .status { display: inline-flex; align-items: center; min-height: 22px; padding: 2px 8px; border-radius: 999px; background: rgba(22,163,74,.1); color: #15803d; font-size: 11px; font-weight: 800; line-height: 1.2; }
    .status.inactive { background: rgba(100,116,139,.12); color: var(--ac-muted); }
    .status.locked { background: rgba(220,38,38,.1); color: #b91c1c; }
    .row-actions { gap: 8px; align-items: center; }
    .user-detail { display: block; color: var(--ac-muted); }
    .user-actions-menu { display: grid; min-width: 180px; padding: 4px; border: 1px solid var(--ac-border); border-radius: 8px; background: var(--ac-surface); box-shadow: var(--ac-sh-sm); }
    .user-actions-menu button { justify-content: flex-start; min-height: 44px; }
    @media (max-width: 767px) { .row-actions .icon-btn { min-width: 44px; min-height: 44px; } }
    .row-actions .icon-btn { width: 30px; height: 30px; border-radius: 7px; }
    .icon-btn { width: 34px; height: 34px; border: 1px solid var(--ac-border); border-radius: 8px; background: var(--ac-surface); color: var(--ac-text-2); cursor: pointer; display: inline-grid; place-items: center; }
    .icon-btn .material-symbols-rounded, .ac-btn .material-symbols-rounded { font-size: 17px; }
    .icon-btn:hover { border-color: var(--ac-primary); color: var(--ac-primary); }
    .icon-btn.danger:hover { border-color: var(--ac-error); color: var(--ac-error); }
    .empty { text-align: center; color: var(--ac-muted); padding: 32px; }
    .editor { width: min(380px, 100%); flex: 0 0 380px; border: 1px solid var(--ac-border); background: var(--ac-surface); border-radius: 8px; padding: 16px; }
    .editor h2 { margin: 0 0 14px; font-size: 16px; }
    form { display: flex; flex-direction: column; gap: 12px; }
    fieldset { border: 1px solid var(--ac-border); border-radius: 8px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
    legend { padding: 0 4px; color: var(--ac-text-2); font-size: 12px; font-weight: 800; }
    .check-row { flex-direction: row; align-items: center; font-weight: 600; color: var(--ac-text-2); }
    .check-row input { width: 16px; height: 16px; }
    .form-actions { justify-content: flex-end; margin-top: 4px; }
    .error { margin: 0 0 10px; padding: 10px 12px; border-radius: 8px; background: var(--ac-error-light); color: var(--ac-error); font-size: 13px; }
    .profile-upload { position: relative; cursor: pointer; }
    .profile-upload-box { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; align-items: center; gap: 12px; min-height: 62px; padding: 10px 12px; border: 1px dashed color-mix(in srgb, var(--ac-primary) 44%, var(--ac-border)); border-radius: 10px; background: linear-gradient(135deg, color-mix(in srgb, var(--ac-primary) 8%, var(--ac-surface)), var(--ac-surface)); color: var(--ac-text); transition: border-color var(--ac-t), box-shadow var(--ac-t), transform var(--ac-t); }
    .profile-upload:hover .profile-upload-box { border-color: var(--ac-primary); box-shadow: 0 10px 24px rgba(37,99,235,.12); transform: translateY(-1px); }
    .profile-upload-box > .material-symbols-rounded { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 10px; background: var(--ac-primary-light); color: var(--ac-primary); font-size: 22px; }
    .profile-upload-box strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--ac-text); }
    .profile-upload-box small { display: block; margin-top: 2px; color: var(--ac-muted); font-size: 11px; font-weight: 700; }
    .profile-upload-box em { justify-self: end; padding: 7px 10px; border-radius: 8px; background: var(--ac-primary); color: #fff; font-size: 12px; font-style: normal; font-weight: 800; }
    .profile-upload-input { position: absolute; inset: 24px 0 0; opacity: 0; cursor: pointer; }
    @media (max-width: 1280px) { .toolbar { grid-template-columns: repeat(2, minmax(0, 1fr)) 44px; } }
    @media (max-width: 1120px) { .editor { width: 100%; flex-basis: auto; } }
    @media (max-width: 720px) { .page-head, .page-actions { flex-direction: column; align-items: stretch; } .toolbar { grid-template-columns: 1fr; } .page-actions { width: 100%; margin-left: 0; } table { min-width: 760px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserListPageComponent implements OnInit {
  protected readonly permissions = permissions;
  private readonly service = inject(UserManagementService);
  private readonly i18n = inject(I18nService);
  private readonly authStore = inject(AuthStore);
  protected readonly branchContext = inject(BranchContextService);
  private readonly organization = inject(OrganizationManagementService);
  private readonly departments = signal<Department[]>([]);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);

  protected searchText = '';
  protected roleCode = '';
  protected branchFilter = '';
  protected departmentFilter = '';
  protected statusFilter: 'all' | 'active' | 'inactive' = 'all';
  protected readonly users = signal<ManagedUser[]>([]);
  protected readonly roles = signal<AssignableRole[]>([]);
  protected readonly languages = signal<UserLanguageOption[]>([]);
  protected readonly timeZones = signal<UserTimeZoneOption[]>([]);
  protected readonly auditRows = signal<UserAuditHistoryItem[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly selectedUser = signal<ManagedUser | null>(null);
  protected readonly editingUserGuid = signal<string | null>(null);
  protected readonly initialLoading = signal(true);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly deletingUserGuid = signal<string | null>(null);
  private userLoadRevision = 0;
  protected readonly errorKey = signal<string | null>(null);
  protected readonly editorOpen = signal(false);

  protected form: UserFormModel = emptyForm();
  private formBaseline = serializeUserForm(this.form);
  private branchReloadReady = false;
  private referenceDataRequest?: Promise<void>;
  private lastBranchCode: string | null = null;
  private readonly branchReloadEffect = effect(() => {
    const branchCode = this.branchContext.selectedBranchCode();
    if (!this.branchReloadReady) {
      this.lastBranchCode = branchCode;
      return;
    }

    if (branchCode !== this.lastBranchCode && !this.branchFilter.trim()) {
      this.lastBranchCode = branchCode;
      untracked(() => void this.loadUsers(1));
    }
  });

  async ngOnInit(): Promise<void> {
    this.initialLoading.set(true);
    try {
      void Promise.allSettled([this.loadRoles(), this.loadDepartments()]);
      await this.branchContext.loadBranches();
      this.lastBranchCode = this.branchContext.selectedBranchCode();
      this.branchReloadReady = true;
      await this.loadUsers();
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

  protected roleFilterOptions() {
    return [
      { label: this.t('Administration.UserManagement.Filter.AllRoles'), value: '' },
      ...this.roles().map(role => ({ label: this.t(role.roleNameKey), value: role.roleCode }))
    ];
  }

  protected roleName(roleCode: string): string {
    const role = this.roles().find(item => item.roleCode === roleCode);
    return role ? this.t(role.roleNameKey) : roleCode.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase());
  }

  protected branchOptions(includeAll = false) {
    return [
      ...(includeAll ? [{ label: 'Current workspace', value: '' }] : []),
      ...this.branchContext.branches().map(branch => ({ label: branch.branchName, value: branch.branchCode }))
    ];
  }
  protected departmentOptions() {
    return [{ label: 'Not assigned', value: '' }, ...this.departments().filter(d => d.isActive && d.branchCode === this.form.branchCode).map(d => ({ label: d.departmentName, value: d.departmentCode }))];
  }
  protected departmentFilterOptions() {
    return [{ label:'All departments',value:'' },...this.departments().filter(d => !this.branchFilter || d.branchCode === this.branchFilter).map(d => ({ label:`${d.departmentName} · ${d.branchName}`,value:d.departmentCode }))].filter((option,index,options) => options.findIndex(other => other.value === option.value) === index);
  }
  protected hasOrganizationRole(): boolean { return this.form.roleCodes.some(code => ['SUPER_ADMIN','HOSPITAL_ADMIN'].includes(code)); }
  protected roleLabel(role: AssignableRole): string { return ['SUPER_ADMIN','HOSPITAL_ADMIN'].includes(role.roleCode) ? `${role.roleCode === 'SUPER_ADMIN' ? 'Super Administrator' : 'Hospital Administrator'} · all branches` : this.t(role.roleNameKey); }
  private async loadDepartments(): Promise<void> {
    const response = await this.organization.searchDepartments('',false);
    if (response.success && response.data) this.departments.set(response.data);
  }

  protected statusOptions() {
    return [
      { label: this.t('Administration.UserManagement.Filter.AllStatuses'), value: 'all' },
      { label: this.t('Administration.UserManagement.Status.Active'), value: 'active' },
      { label: this.t('Administration.UserManagement.Status.Inactive'), value: 'inactive' }
    ];
  }

  protected languageOptions() {
    return [
      { label: '', value: '' },
      ...this.languages().map(language => ({ label: language.englishName, value: language.languageCode }))
    ];
  }

  protected timeZoneOptions() {
    return [
      { label: '', value: '' },
      ...this.timeZones().map(timeZone => ({ label: this.t(timeZone.displayNameKey), value: timeZone.timeZoneCode }))
    ];
  }

  protected async loadUsers(pageNumber = this.pageNumber()): Promise<void> {
    const revision = ++this.userLoadRevision;
    this.loading.set(true);
    try {
      const response = await this.service.searchUsers({
        searchText: this.searchText.trim(),
        roleCode: this.roleCode,
        isActive: this.statusFilter === 'all' ? null : this.statusFilter === 'active',
        branchCode: this.branchFilter.trim() || this.branchContext.selectedBranchCode() || '',
        departmentCode: this.departmentFilter.trim(),
        languageCode: undefined,
        timeZoneCode: undefined,
        sortColumn: 'FullName',
        sortDirection: 'ASC',
        pageNumber,
        pageSize: this.pageSize()
      });

      if (revision !== this.userLoadRevision) return;
      if (response.success && response.data) {
        this.users.set(response.data.items);
        this.totalCount.set(response.data.totalCount);
        this.pageNumber.set(response.data.pageNumber);
        this.pageSize.set(response.data.pageSize);
        return;
      }

      this.errorKey.set(response.message);
    } finally {
      if (revision === this.userLoadRevision) this.loading.set(false);
    }
  }

  protected async loadRoles(): Promise<void> {
    const response = await this.service.getAssignableRoles();
    if (response.success && response.data) {
      this.roles.set(response.data);
    }
  }

  private loadEditorOptions(): void {
    this.referenceDataRequest ??= this.loadReferenceData().catch(() => {
      this.referenceDataRequest = undefined;
    });
  }

  private async loadReferenceData(): Promise<void> {
    const response = await this.service.getReferenceData();
    if (response.success && response.data) {
      this.languages.set(response.data.languages);
      this.timeZones.set(response.data.timeZones);
    } else {
      this.referenceDataRequest = undefined;
    }
  }

  protected async changePageSize(pageSize: number): Promise<void> {
    this.pageSize.set(pageSize);
    await this.loadUsers(1);
  }

  protected selectUser(user: ManagedUser): void {
    this.selectedUser.set(user);
    if (this.can(permissions.edit)) this.startEdit(user);
  }

  protected startCreate(): void {
    this.editingUserGuid.set(null);
    this.selectedUser.set(null);
    this.form = {
      ...emptyForm(),
      branchCode: this.branchContext.selectedBranch()?.branchCode ?? '',
      branchNameKey: this.branchContext.selectedBranch()?.branchName ?? ''
    };
    this.formBaseline = serializeUserForm(this.form);
    this.errorKey.set(null);
    this.editorOpen.set(true);
    this.loadEditorOptions();
  }

  protected startEdit(user: ManagedUser): void {
    this.selectedUser.set(user);
    this.editingUserGuid.set(user.userGuid);
    this.form = {
      email: user.email,
      password: '',
      fullName: user.fullName,
      mobileNo: user.mobileNo ?? '',
      hospitalGuid: user.hospitalGuid ?? '',
      hospitalName: user.hospitalName ?? '',
      branchCode: user.branchCode ?? '',
      branchNameKey: user.branchNameKey ?? '',
      departmentCode: user.departmentCode ?? '',
      departmentNameKey: user.departmentNameKey ?? '',
      languageCode: user.languageCode ?? '',
      timeZoneCode: user.timeZoneCode ?? '',
      isEmailVerified: user.isEmailVerified,
      roleCodes: [...user.roleCodes],
      rowVersion: user.rowVersion
    };
    this.formBaseline = serializeUserForm(this.form);
    this.errorKey.set(null);
    this.editorOpen.set(true);
    this.loadEditorOptions();
  }

  protected clearForm(): void {
    this.form = emptyForm();
    this.formBaseline = serializeUserForm(this.form);
    this.editingUserGuid.set(null);
    this.errorKey.set(null);
    this.editorOpen.set(false);
  }

  protected closeEditor(): void {
    if (this.saving()) return;
    this.clearForm();
  }

  protected hasRole(roleCode: string): boolean {
    return this.form.roleCodes.includes(roleCode);
  }

  protected toggleRole(roleCode: string): void {
    this.form.roleCodes = this.hasRole(roleCode)
      ? this.form.roleCodes.filter((code) => code !== roleCode)
      : [...this.form.roleCodes, roleCode].sort();
  }

  protected async saveUser(): Promise<void> {
    if (this.saving()) return;
    if (!this.form.branchCode) {
      this.errorKey.set('Choose an assigned branch before saving this staff account.');
      return;
    }
    this.saving.set(true);
    this.errorKey.set(null);

    try {
      const userGuid = this.editingUserGuid();
      let response = userGuid
        ? await this.service.updateUser(userGuid, this.form)
        : await this.service.createUser(this.form);

      if (response.success && response.data && userGuid && this.rolesChanged()) {
        response = await this.service.assignRoles(userGuid, this.form.roleCodes);
      }

      await this.handleUserResponse(response, userGuid ? 'Administration.UserManagement.Messages.Updated' : 'Administration.UserManagement.Messages.Created');
    } catch {
      this.errorKey.set('Administration.UserManagement.Errors.ConcurrencyConflict');
    } finally {
      this.saving.set(false);
    }
  }

  protected async toggleStatus(user: ManagedUser): Promise<void> {
    const response = await this.service.setStatus(user.userGuid, !user.isActive);
    await this.handleUserResponse(response, 'Administration.UserManagement.Messages.StatusChanged');
  }

  protected async unlock(user: ManagedUser): Promise<void> {
    const response = await this.service.unlockUser(user.userGuid);
    await this.handleUserResponse(response, 'Administration.UserManagement.Messages.Unlocked');
  }

  protected async resetPassword(user: ManagedUser): Promise<void> {
    const response = await this.service.initiatePasswordReset(user.userGuid, { password: defaultResetPassword });
    response.success
      ? this.toast.success(this.t('Auth.Messages.ResetPasswordSuccessful'))
      : this.toast.error(this.t(response.message));
  }

  protected async uploadProfileImage(event: Event): Promise<void> {
    const userGuid = this.editingUserGuid();
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!userGuid || !file) {
      return;
    }

    const base64Content = await readFileAsBase64(file);
    const response = await this.service.uploadProfileImage(userGuid, file.name, file.type, base64Content);
    await this.handleUserResponse(response, 'Administration.UserManagement.Messages.ProfileImageUploaded');
  }

  protected async exportUsers(): Promise<void> {
    const response = await this.service.exportUsers({
      searchText: this.searchText.trim(),
      roleCode: this.roleCode,
      isActive: this.statusFilter === 'all' ? null : this.statusFilter === 'active',
      branchCode: this.branchFilter.trim() || this.branchContext.selectedBranchCode() || '',
      departmentCode: this.departmentFilter.trim(),
      languageCode: undefined,
      timeZoneCode: undefined
    });

    if (!response.success || !response.data) {
      this.toast.error(this.t(response.message));
      return;
    }

    downloadBase64(response.data.fileName, response.data.contentType, response.data.base64Content);
    this.toast.success(this.t('Administration.UserManagement.Messages.ExportReady'));
  }

  protected async loadAudit(user: ManagedUser): Promise<void> {
    const response = await this.service.getAuditHistory(user.userGuid);
    if (response.success && response.data) {
      this.auditRows.set(response.data);
    }
  }

  protected async deleteUser(user: ManagedUser): Promise<void> {
    if (this.deletingUserGuid()) return;
    this.deletingUserGuid.set(user.userGuid);
    try {
      const confirmed = await this.dialog.confirm({
        title: this.t('Administration.UserManagement.Actions.Delete'),
        message: this.t('Administration.UserManagement.Confirm.Delete'),
        details: user.fullName,
        confirmText: this.t('Administration.UserManagement.Actions.Delete'),
        cancelText: this.t('Administration.UserManagement.Actions.Cancel'),
        intent: 'danger',
        icon: 'delete'
      });

      if (!confirmed) {
        return;
      }

      ++this.userLoadRevision;
      this.loading.set(false);
      const response = await this.service.deleteUser(user.userGuid);
      if (!response.success || !response.data?.succeeded) {
        this.toast.error(this.t(response.success ? 'Common.Errors.UnhandledException' : response.message));
        return;
      }

      this.toast.success(this.t('Administration.UserManagement.Messages.Deleted'));
      this.users.update(rows => rows.filter(row => row.userGuid !== user.userGuid));
      this.totalCount.update(count => Math.max(0, count - 1));
      if (this.editingUserGuid() === user.userGuid || this.selectedUser()?.userGuid === user.userGuid) this.clearForm();
      const lastPage = Math.max(1, Math.ceil(this.totalCount() / this.pageSize()));
      await this.loadUsers(Math.min(this.pageNumber(), lastPage));
    } catch {
      this.toast.error(this.t('Common.Errors.UnhandledException'));
    } finally {
      this.deletingUserGuid.set(null);
    }
  }

  hasUnsavedChanges(): boolean {
    return serializeUserForm(this.form) !== this.formBaseline;
  }

  unsavedChangesMessage(): string {
    return 'Your user form has changes that have not been saved.';
  }

  protected isLocked(user: ManagedUser): boolean {
    return !!user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now();
  }

  protected statusLabel(user: ManagedUser): string {
    if (this.isLocked(user)) {
      return this.t('Administration.UserManagement.Status.Locked');
    }

    return this.t(user.isActive ? 'Administration.UserManagement.Status.Active' : 'Administration.UserManagement.Status.Inactive');
  }

  protected userSaveLabel(): string {
    if (this.saving()) {
      return this.editingUserGuid() ? 'Updating user...' : 'Saving user...';
    }

    return this.editingUserGuid() ? 'Update user' : this.t('Administration.UserManagement.Actions.Save');
  }

  private rolesChanged(): boolean {
    const current = [...this.form.roleCodes].sort().join('|');
    const original = [...(this.selectedUser()?.roleCodes ?? [])].sort().join('|');
    return current !== original;
  }

  private async handleUserResponse(response: { success: boolean; message: string; data: ManagedUser | null }, successKey: string): Promise<void> {
    if (!response.success || !response.data) {
      this.errorKey.set(response.message);
      this.toast.error(this.t(response.message));
      return;
    }

    this.toast.success(this.t(successKey));
    this.startEdit(response.data);
    this.editorOpen.set(false);
    await this.loadUsers();
  }
}

function emptyForm(): UserFormModel {
  return {
    email: '',
    password: '',
    fullName: '',
    mobileNo: '',
    hospitalGuid: '',
    hospitalName: '',
    branchCode: '',
    branchNameKey: '',
    departmentCode: '',
    departmentNameKey: '',
    languageCode: '',
    timeZoneCode: '',
    isEmailVerified: false,
    roleCodes: [],
    rowVersion: ''
  };
}

function serializeUserForm(form: UserFormModel): string {
  return JSON.stringify({
    ...form,
    roleCodes: [...form.roleCodes].sort()
  });
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.readAsDataURL(file);
  });
}

function downloadBase64(fileName: string, contentType: string, base64Content: string): void {
  const bytes = Uint8Array.from(atob(base64Content), character => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: contentType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
