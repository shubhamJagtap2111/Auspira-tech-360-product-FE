import { HospitalSaveSection, mergeHospitalSave, hasHospitalDraft } from './hospital-profile-save';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthStore } from '../../../core/auth/auth.store';
import { BranchContextService } from '../../../core/context/branch-context.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AcGridLoaderComponent } from '../../../shared/ui/grid-loader/grid-loader.component';
import { AcDropdownComponent } from '../../../shared/ui/dropdown/dropdown.component';
import { HospitalProfile, HospitalSetting } from './hospital-management.models';
import { HospitalManagementService } from './hospital-management.service';

const permissions = {
  edit: 'Administration.Hospital.Edit',
  branding: 'Administration.Hospital.Branding',
  settings: 'Administration.Hospital.Settings',
  subscription: 'Administration.Hospital.Subscription'
};
type HospitalTab = 'profile' | 'branding' | 'settings' | 'subscription';
type ProfileGroup = 'general' | 'contact' | 'registration';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, AcGridLoaderComponent, AcDropdownComponent],
  template: `
    <section class="hospital-page ac-workspace">
      <header class="page-head ac-workspace-head">
        <div>
          <div class="profile-heading">
            <h1 class="ac-page-title">Hospital profile</h1>
            <button class="ac-btn ac-btn-secondary profile-refresh" type="button" (click)="loadProfile()" [disabled]="saving() || loading()" [attr.aria-label]="t('Administration.Rbac.Actions.Refresh')">
              <span class="material-symbols-rounded" aria-hidden="true">refresh</span>
            </button>
          </div>
          @if (profile(); as hospital) {
            <div class="hospital-identity">
              <strong>{{ hospital.hospitalName }}</strong>
              <span>{{ hospital.hospitalCode }}{{ hospital.address.cityName ? ' · ' + hospital.address.cityName : '' }}</span>
              <span class="ac-badge" [class.ac-badge-success]="hospital.isActive" [class.ac-badge-secondary]="!hospital.isActive">{{ t(hospital.isActive ? 'Administration.UserManagement.Status.Active' : 'Administration.UserManagement.Status.Inactive') }}</span>
            </div>
          }
        </div>
      </header>

      @if (loading()) {
        <ac-grid-loader title="Loading hospital profile..." message="Preparing hospital administration details." />
      }

      @if (loadError()) {
        <section class="panel error-state">
          <span class="material-symbols-rounded">cloud_off</span>
          <div>
            <h2>{{ t('Common.Errors.UnhandledException') }}</h2>
            <p>{{ loadError() }}</p>
          </div>
          <button class="ac-btn ac-btn-primary" type="button" (click)="loadProfile()">
            <span class="material-symbols-rounded">refresh</span>
            {{ t('Administration.Rbac.Actions.Refresh') }}
          </button>
        </section>
      } @else if (profile(); as form) {
        <nav class="hospital-nav" aria-label="Hospital sections">
          @for (tab of tabs; track tab.id) {
            @if (tab.id === 'profile' || can(permissions[tab.id])) {
              <button class="ac-btn ac-btn-ghost" type="button" [attr.aria-pressed]="activeTab() === tab.id" (click)="activeTab.set(tab.id)">{{ tab.label }}</button>
            }
          }
        </nav>

        @if (activeTab() === 'profile') {
          <nav class="hospital-nav profile-groups" aria-label="Profile sections">
            @for (group of groups; track group.id) {
              <button class="ac-btn ac-btn-ghost" type="button" [attr.aria-pressed]="profileGroup() === group.id" (click)="profileGroup.set(group.id)">{{ group.label }}</button>
            }
          </nav>
          @if (profileGroup() === 'general') {
            <section class="panel" id="hospital-profile" tabindex="-1" aria-label="Hospital profile">
              <div class="section-title">
                <span class="material-symbols-rounded">badge</span>
                <div>
                  <h2>General</h2>
                </div>
              </div>
              <div class="form-grid">
                <label><span>{{ t('Administration.Hospital.Fields.HospitalCode') }}</span><input class="ac-input" name="hospitalCode" [(ngModel)]="form.hospitalCode" /></label>
                <label><span>Hospital name *</span><input class="ac-input" name="hospitalName" [(ngModel)]="form.hospitalName" required placeholder="Hospital name shown on prescriptions" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.LegalName') }}</span><input class="ac-input" name="legalName" [(ngModel)]="form.legalName" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.ShortName') }}</span><input class="ac-input" name="shortName" [(ngModel)]="form.shortName" /></label>
                <label><span>Website</span><input class="ac-input" type="url" name="websiteUrl" [(ngModel)]="form.websiteUrl" placeholder="https://hospital.com" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.EstablishedDate') }}</span><input class="ac-input" type="date" name="establishedDate" [(ngModel)]="form.establishedDate" /></label>
                <label><span>Default language</span><ac-dropdown name="primaryLanguageCode" [(ngModel)]="form.primaryLanguageCode" [options]="[{label:'English',value:'en-US'},{label:'Hindi',value:'hi-IN'},{label:'Marathi',value:'mr-IN'}]" /></label>
                <label><span>Time zone</span><ac-dropdown name="timeZoneCode" [(ngModel)]="form.timeZoneCode" [options]="[{label:'India (IST)',value:'Asia/Kolkata'},{label:'UTC',value:'UTC'}]" /></label>
                <label><span>Currency</span><ac-dropdown name="currencyCode" [(ngModel)]="form.currencyCode" [options]="[{label:'Indian Rupee (INR)',value:'INR'},{label:'US Dollar (USD)',value:'USD'},{label:'UAE Dirham (AED)',value:'AED'}]" /></label>
              </div>
            </section>

          } @else if (profileGroup() === 'contact') {
            <section class="panel" id="hospital-address" tabindex="-1" aria-label="Hospital address">
              <div class="section-title">
                <span class="material-symbols-rounded">location_on</span>
                <div>
                  <h2>{{ t('Administration.Hospital.Section.Address') }}</h2>
                </div>
              </div>
              <div class="form-grid">
                <label class="wide"><span>{{ t('Administration.Hospital.Fields.AddressLine1') }}</span><input class="ac-input" name="addressLine1" [(ngModel)]="form.address.addressLine1" /></label>
                <label class="wide"><span>{{ t('Administration.Hospital.Fields.AddressLine2') }}</span><input class="ac-input" name="addressLine2" [(ngModel)]="form.address.addressLine2" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.CityName') }}</span><input class="ac-input" name="cityName" [(ngModel)]="form.address.cityName" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.StateName') }}</span><input class="ac-input" name="stateName" [(ngModel)]="form.address.stateName" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.CountryCode') }}</span><input class="ac-input" name="countryCode" [(ngModel)]="form.address.countryCode" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.PostalCode') }}</span><input class="ac-input" name="postalCode" [(ngModel)]="form.address.postalCode" /></label>
              </div>
            </section>

            <section class="panel" id="hospital-contact" tabindex="-1" aria-label="Hospital contact">
              <div class="section-title">
                <span class="material-symbols-rounded">call</span>
                <div>
                  <h2>{{ t('Administration.Hospital.Section.Contact') }}</h2>
                </div>
              </div>
              <div class="form-grid">
                <label><span>{{ t('Administration.Hospital.Fields.PrimaryPhone') }}</span><input class="ac-input" name="primaryPhone" [(ngModel)]="form.contact.primaryPhone" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.SecondaryPhone') }}</span><input class="ac-input" name="secondaryPhone" [(ngModel)]="form.contact.secondaryPhone" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.EmergencyPhone') }}</span><input class="ac-input" name="emergencyPhone" [(ngModel)]="form.contact.emergencyPhone" /></label>
                <label class="wide"><span>{{ t('Administration.Hospital.Fields.Email') }}</span><input class="ac-input" type="email" name="email" [(ngModel)]="form.contact.email" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.Fax') }}</span><input class="ac-input" name="fax" [(ngModel)]="form.contact.fax" /></label>
              </div>
            </section>

          } @else if (profileGroup() === 'registration') {
            <section class="panel" id="hospital-license" tabindex="-1" aria-label="Hospital license">
              <div class="section-title">
                <span class="material-symbols-rounded">verified_user</span>
                <div>
                  <h2>{{ t('Administration.Hospital.Section.License') }}</h2>
                </div>
              </div>
              <div class="form-grid">
                <label><span>{{ t('Administration.Hospital.Fields.LicenseNumber') }}</span><input class="ac-input" name="licenseNumber" [(ngModel)]="form.license.licenseNumber" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.LicenseType') }}</span><input class="ac-input" name="licenseType" [(ngModel)]="form.license.licenseType" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.IssuingAuthority') }}</span><input class="ac-input" name="issuingAuthority" [(ngModel)]="form.license.issuingAuthority" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.ValidFrom') }}</span><input class="ac-input" type="date" name="validFrom" [(ngModel)]="form.license.validFrom" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.ValidTo') }}</span><input class="ac-input" type="date" name="validTo" [(ngModel)]="form.license.validTo" /></label>
              </div>
            </section>

            <section class="panel" id="hospital-gst" tabindex="-1" aria-label="Hospital gst">
              <div class="section-title">
                <span class="material-symbols-rounded">receipt_long</span>
                <div>
                  <h2>{{ t('Administration.Hospital.Section.Gst') }}</h2>
                </div>
              </div>
              <div class="form-grid">
                <label><span>{{ t('Administration.Hospital.Fields.Gstin') }}</span><input class="ac-input" name="gstin" [(ngModel)]="form.gst.gstin" maxlength="15" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.LegalBusinessName') }}</span><input class="ac-input" name="legalBusinessName" [(ngModel)]="form.gst.legalBusinessName" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.RegistrationState') }}</span><input class="ac-input" name="registrationState" [(ngModel)]="form.gst.registrationState" /></label>
                <label><span>{{ t('Administration.Hospital.Fields.RegistrationDate') }}</span><input class="ac-input" type="date" name="registrationDate" [(ngModel)]="form.gst.registrationDate" /></label>
              </div>
            </section>
          }
        } @else if (activeTab(); as tab) {
          <div class="panel">
            @if (tab === 'branding') {
              <section class="ac-admin-form-section">
                <div class="ac-admin-section-title"><span class="material-symbols-rounded">imagesmode</span><h3>{{ t('Administration.Hospital.Section.Branding') }}</h3></div>
                <div class="form-grid">
                  <label class="wide"><span>{{ t('Administration.Hospital.Fields.LogoUrl') }}</span><input class="ac-input" name="logoUrl" [(ngModel)]="form.branding.logoUrl" /></label>
                  <label class="wide"><span>{{ t('Administration.Hospital.Fields.FaviconUrl') }}</span><input class="ac-input" name="faviconUrl" [(ngModel)]="form.branding.faviconUrl" /></label>
                  <label><span>{{ t('Administration.Hospital.Fields.PrimaryColor') }}</span><input class="ac-input" type="color" name="primaryColor" [(ngModel)]="form.branding.primaryColor" /></label>
                  <label><span>{{ t('Administration.Hospital.Fields.SecondaryColor') }}</span><input class="ac-input" type="color" name="secondaryColor" [(ngModel)]="form.branding.secondaryColor" /></label>
                  <label><span>{{ t('Administration.Hospital.Fields.AccentColor') }}</span><input class="ac-input" type="color" name="accentColor" [(ngModel)]="form.branding.accentColor" /></label>
                </div>
              </section>
            }
            @if (tab === 'settings') {
              <section class="ac-admin-form-section">
                <div class="ac-admin-section-title"><span class="material-symbols-rounded">tune</span><h3>{{ t('Administration.Hospital.Section.Settings') }}</h3></div>
                <div class="setting-list">
                  @for (setting of form.settings; track setting.settingKey; let index = $index) {
                    <div class="setting-row">
                      <input class="ac-input" [name]="'settingKey_' + index" [(ngModel)]="setting.settingKey" [attr.aria-label]="t('Administration.Hospital.Fields.SettingKey')" />
                      <input class="ac-input" [name]="'settingValue_' + index" [(ngModel)]="setting.settingValue" [attr.aria-label]="t('Administration.Hospital.Fields.SettingValue')" />
                    </div>
                  }
                </div>
                <button class="ac-btn ac-btn-secondary" type="button" (click)="addSetting()">{{ t('Administration.Hospital.Actions.AddSetting') }}</button>
              </section>
            }
            @if (tab === 'subscription') {
              <section class="ac-admin-form-section">
                <div class="ac-admin-section-title"><span class="material-symbols-rounded">workspace_premium</span><h3>{{ t('Administration.Hospital.Section.Subscription') }}</h3></div>
                <dl class="subscription-summary">
                  <dt>{{ t('Administration.Hospital.Fields.PlanName') }}</dt><dd>{{ t(form.subscription.planNameKey) }}</dd>
                  <dt>{{ t('Administration.Hospital.Fields.SubscriptionStatus') }}</dt><dd>{{ t(subscriptionStatusKey(form.subscription.statusCode)) }}</dd>
                </dl>
                <div class="form-grid">
                  <label><span>{{ t('Administration.Hospital.Fields.PlanName') }}</span><input class="ac-input" name="planCode" [(ngModel)]="form.subscription.planCode" /></label>
                  <label><span>{{ t('Administration.Hospital.Fields.SubscriptionStatus') }}</span><input class="ac-input" name="statusCode" [(ngModel)]="form.subscription.statusCode" /></label>
                  <label><span>{{ t('Administration.Hospital.Fields.SubscriptionEndDate') }}</span><input class="ac-input" type="date" name="subscriptionEndDate" [(ngModel)]="form.subscription.endDate" /></label>
                  <label><span>{{ t('Administration.Hospital.Fields.MaxUsers') }}</span><input class="ac-input" type="number" min="0" name="maxUsers" [(ngModel)]="form.subscription.maxUsers" /></label>
                  <label><span>{{ t('Administration.Hospital.Fields.MaxBranches') }}</span><input class="ac-input" type="number" min="0" name="maxBranches" [(ngModel)]="form.subscription.maxBranches" /></label>
                </div>
              </section>
            }
          </div>
        }

        @if (canSaveTab()) {
          <footer class="profile-actions">
            <span role="status">{{ hasUnsavedChanges() ? 'Unsaved changes in this section' : '' }}</span>
            <button class="ac-btn ac-btn-primary" type="button" (click)="saveActiveTab()" [disabled]="saving() || !hasUnsavedChanges()">
              <span class="material-symbols-rounded" aria-hidden="true">save</span>{{ saving() ? 'Saving…' : saveLabel() }}
            </button>
          </footer>
        }
      }
    </section>
  `,
  styles: `
    .hospital-page { display: grid; gap: 16px; }
    .page-head > div { width: 100%; min-width: 0; }
    .profile-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .hospital-identity, .hospital-nav, .profile-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
    .hospital-identity { margin-block-start: 6px; color: var(--ac-muted); font-size: 13px; overflow-wrap: anywhere; }
    .hospital-identity strong { color: var(--ac-text); }
    .profile-refresh { flex: 0 0 auto; width: 40px; max-width: 40px; padding-inline: 8px; justify-content: center; }
    .hospital-nav { border-bottom: 1px solid var(--ac-border); padding-bottom: 8px; }
    .hospital-nav button[aria-pressed='true'] { background: var(--ac-primary-light); color: var(--ac-primary); }
    .profile-groups { border: 0; padding-bottom: 0; }
    .panel { min-width: 0; padding: 24px; border: 1px solid var(--ac-border); border-radius: 12px; background: var(--ac-surface); }
    .panel h2 { margin: 0; font-size: 16px; }
    .section-title { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
    .section-title .material-symbols-rounded { color: var(--ac-primary); }
    .form-grid, .setting-row { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 12px; }
    .form-grid .wide { grid-column: span 2; }
    label { display: grid; gap: 6px; color: var(--ac-text-2); }
    .profile-actions { justify-content: flex-end; }
    .profile-actions span[role='status'] { color: var(--ac-muted); font-size: 13px; }
    .setting-row, .subscription-summary { grid-template-columns: repeat(2, minmax(0,1fr)); margin-bottom: 12px; }
    .subscription-summary { display: grid; gap: 8px; }
    .subscription-summary dd { margin: 0; }
    .error-state { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    @media (max-width: 767px) {
      .profile-heading .profile-refresh { width: 44px; min-width: 44px; max-width: 44px; }
      .hospital-nav button { min-height: 44px; }
      .form-grid, .setting-row { grid-template-columns: minmax(0,1fr); }
      .form-grid .wide { grid-column: auto; }
      .profile-actions .ac-btn { width: 100%; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HospitalManagementPageComponent implements OnInit {
  protected readonly permissions = permissions;
  private readonly service = inject(HospitalManagementService);
  private readonly i18n = inject(I18nService);
  private readonly authStore = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly branchContext = inject(BranchContextService);

  protected readonly profile = signal<HospitalProfile | null>(null);
  private readonly savedProfile = signal<HospitalProfile | null>(null);
  protected readonly activeTab = signal<HospitalTab>('profile');
  protected readonly profileGroup = signal<ProfileGroup>('general');
  protected readonly tabs: ReadonlyArray<{ id: HospitalTab; label: string }> = [
    { id: 'profile', label: 'Profile' },
    { id: 'branding', label: 'Branding' },
    { id: 'settings', label: 'Settings' },
    { id: 'subscription', label: 'Subscription' }
  ];
  protected readonly groups: ReadonlyArray<{ id: ProfileGroup; label: string }> = [
    { id: 'general', label: 'General' },
    { id: 'contact', label: 'Address & contact' },
    { id: 'registration', label: 'License & tax' }
  ];

  protected hasUnsavedChanges(): boolean {
    return hasHospitalDraft(this.profile(), this.savedProfile(), this.activeTab());
  }

  protected canSaveTab(): boolean {
    const tab = this.activeTab();
    return !!this.profile() && this.can(permissions[tab === 'profile' ? 'edit' : tab]);
  }

  protected saveLabel(): string {
    const tab = this.activeTab();
    return tab === 'subscription' ? 'Save subscription' : this.t({
      profile: 'Administration.Hospital.Actions.SaveProfile',
      branding: 'Administration.Hospital.Actions.SaveBranding',
      settings: 'Administration.Hospital.Actions.SaveSettings'
    }[tab]);
  }
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    await this.loadProfile();
  }

  protected t(key: string): string {
    return this.i18n.translate(key);
  }

  protected can(permissionCode: string): boolean {
    return this.authStore.hasPermission(permissionCode);
  }

  protected subscriptionStatusKey(statusCode: string): string {
    return `Hospital.Subscription.Status.${statusCode || 'UNKNOWN'}`;
  }

  private profileRequestRevision = 0;

  protected async loadProfile(): Promise<void> {
    if (this.saving()) return;
    const revision = ++this.profileRequestRevision;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const response = await this.service.getProfile();
      if (revision !== this.profileRequestRevision) return;
      if (response.success && response.data) {
        this.savedProfile.set(structuredClone(response.data));
        this.profile.set(response.data);
        this.branchContext.setHospitalName(response.data.hospitalName);
        return;
      }

      this.profile.set(null);
      const message = this.t(response.message);
      this.loadError.set(message);
      this.toast.error(message);
    } catch {
      if (revision !== this.profileRequestRevision) return;
      this.profile.set(null);
      const message = 'The hospital profile did not load. Please check the API service and try again.';
      this.loadError.set(message);
      this.toast.error(message);
    } finally {
      if (revision === this.profileRequestRevision) this.loading.set(false);
    }
  }

  protected async saveActiveTab(): Promise<void> {
    const draft = this.profile();
    const saved = this.savedProfile();
    if (!draft || !saved || !this.canSaveTab() || !this.hasUnsavedChanges()) return;

    const tab = this.activeTab();
    const submitted = structuredClone(draft);
    if (tab === 'branding') {
      await this.save(submitted, tab, () => this.service.updateBranding(submitted.branding), 'Administration.Hospital.Messages.BrandingUpdated');
    } else if (tab === 'settings') {
      await this.save(submitted, tab, () => this.service.updateSettings(submitted.settings), 'Administration.Hospital.Messages.SettingsUpdated');
    } else {
      const payload = tab === 'subscription'
        ? { ...saved, subscription: submitted.subscription, rowVersion: submitted.rowVersion }
        : { ...submitted, subscription: saved.subscription };
      await this.save(submitted, tab, () => this.service.updateProfile(payload), 'Administration.Hospital.Messages.Updated');
    }
  }

  protected addSetting(): void {
    const current = this.profile();
    if (!current) {
      return;
    }

    this.profile.set({ ...current, settings: [...current.settings, createSetting()] });
  }

  private async save(submitted: HospitalProfile, section: HospitalSaveSection, operation: () => Promise<{ success: boolean; message: string; data: HospitalProfile | null }>, successKey: string): Promise<boolean> {
    if (this.saving()) {
      return false;
    }

    ++this.profileRequestRevision;
    this.loading.set(false);
    this.saving.set(true);
    try {
      const response = await operation();
      if (!response.success || !response.data) {
        this.toast.error(this.t(response.message));
        return false;
      }

      this.savedProfile.set(structuredClone(response.data));
      this.profile.set(mergeHospitalSave(this.profile() ?? submitted, submitted, response.data, section));
      this.branchContext.setHospitalName(response.data.hospitalName);
      this.toast.success(this.t(successKey));
      return true;
    } catch {
      this.toast.error(this.t('Administration.Hospital.Messages.SaveFailed'));
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}

function createSetting(): HospitalSetting {
  return {
    settingKey: '',
    settingValue: '',
    dataType: 'String',
    descriptionKey: null,
    isActive: true
  };
}
