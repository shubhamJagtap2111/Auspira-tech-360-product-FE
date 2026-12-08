import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { pendingChangesGuard } from './core/guards/pending-changes.guard';
import { permissionGuard } from './core/guards/permission.guard';

export const routes: Routes = [
  { path: 'book/:link', loadComponent: () => import('./features/appointments/public-booking-page.component').then(m => m.PublicBookingPageComponent) },
  { path: 'appointments/booking', canActivate: [authGuard, permissionGuard], data: { permission: 'Appointments.View' }, loadComponent: () => import('./features/appointments/booking-centre-page.component').then(m => m.BookingCentrePageComponent) },
  { path: 'inpatient-care', canActivate: [authGuard, permissionGuard], data: { permission: 'InpatientCare.View' }, loadComponent: () => import('./features/inpatient-care/inpatient-care-page.component').then(m => m.InpatientCarePageComponent) },
  { path: 'orders', canActivate: [authGuard, permissionGuard], data: { permission: 'Orders.View' }, loadComponent: () => import('./features/orders/shared-orders-page.component').then(m => m.SharedOrdersPageComponent) },
  { path: 'integrations', canActivate: [authGuard, permissionGuard], data: { permission: 'Integrations.View' }, loadComponent: () => import('./features/integrations/integrations-page.component').then(m => m.IntegrationsPageComponent) },
  { path: 'certificates', canActivate: [authGuard, permissionGuard], canDeactivate: [pendingChangesGuard], data: { permission: 'Certificates.View' }, loadComponent: () => import('./features/certificates/certificates-page.component').then(m => m.CertificatesPageComponent) },
  { path: 'chat', canActivate: [authGuard], loadComponent: () => import('./features/chat/staff-chat-page.component').then(m => m.StaffChatPageComponent) },
  { path: 'notifications', canActivate: [authGuard], loadComponent: () => import('./features/notifications/notification-inbox-page.component').then(m => m.NotificationInboxPageComponent) },
  { path: 'prescription-access', loadComponent: () => import('./features/opd/prescription-access-page.component').then(m => m.PrescriptionAccessPageComponent) },
  {
    path: 'auth/login',
    loadComponent: () =>
      import('./features/auth/login-page.component').then(m => m.LoginPageComponent)
  },
  {
    path: 'auth/google-callback',
    loadComponent: () =>
      import('./features/auth/google-callback-page.component').then(m => m.GoogleCallbackPageComponent)
  },
  {
    path: 'auth/forgot-password',
    loadComponent: () =>
      import('./features/auth/forgot-password-page.component').then(m => m.ForgotPasswordPageComponent)
  },
  {
    path: 'auth/reset-password',
    loadComponent: () =>
      import('./features/auth/reset-password-page.component').then(m => m.ResetPasswordPageComponent)
  },
  {
    path: 'auth/verify-email',
    loadComponent: () =>
      import('./features/auth/verify-email-page.component').then(m => m.VerifyEmailPageComponent)
  },
  {
    path: 'auth/change-password',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/change-password-page.component').then(m => m.ChangePasswordPageComponent)
  },
  {
    path: '',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Administration.Dashboard.View' },
    loadComponent: () =>
      import('./features/dashboard/dashboard-page.component').then(m => m.DashboardPageComponent)
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/profile-page.component').then(m => m.ProfilePageComponent)
  },
  profileActionRoute('profile/account-settings', 'account'),
  profileActionRoute('profile/security-settings', 'security'),
  profileActionRoute('profile/activity-logs', 'activity'),
  profileActionRoute('profile/change-password', 'password'),
  {
    path: 'patients/register',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Patients.Create', registrationWorkspace: true },
    loadComponent: () =>
      import('./features/patients/patient-list-page.component').then(m => m.PatientListPageComponent)
  },
  {
    path: 'patients/:patientGuid',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Patients.View' },
    loadComponent: () =>
      import('./features/patients/patient-profile-page.component').then(m => m.PatientProfilePageComponent)
  },
  {
    path: 'patients',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Patients.View' },
    loadComponent: () =>
      import('./features/patients/patient-list-page.component').then(m => m.PatientListPageComponent)
  },
  {
    path: 'doctors/:doctorGuid',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Doctors.View' },
    loadComponent: () =>
      import('./features/doctors/doctor-profile-page.component').then(m => m.DoctorProfilePageComponent)
  },
  {
    path: 'doctors',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Doctors.View' },
    loadComponent: () =>
      import('./features/doctors/doctor-list-page.component').then(m => m.DoctorListPageComponent)
  },
  {
    path: 'appointments',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Appointments.View' },
    loadComponent: () =>
      import('./features/appointments/appointment-page.component').then(m => m.AppointmentPageComponent)
  },
  {
    path: 'administration/users',
    canActivate: [authGuard, permissionGuard],
    canDeactivate: [pendingChangesGuard],
    data: { permission: 'Administration.UserManagement.View' },
    loadComponent: () =>
      import('./features/administration/users/user-list-page.component').then(m => m.UserListPageComponent)
  },
  {
    path: 'administration/roles',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Administration.Roles.View' },
    loadComponent: () =>
      import('./features/administration/rbac/role-management-page.component').then(m => m.RoleManagementPageComponent)
  },
  {
    path: 'administration/permissions',
    redirectTo: 'administration/roles',
    pathMatch: 'full'
  },
  {
    path: 'administration/hospital',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Administration.Hospital.View' },
    loadComponent: () =>
      import('./features/administration/hospital/hospital-management-page.component').then(m => m.HospitalManagementPageComponent)
  },
  {
    path: 'administration/branches',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Administration.Branch.View' },
    loadComponent: () =>
      import('./features/administration/branches/branch-management-page.component').then(m => m.BranchManagementPageComponent)
  },
  {
    path: 'administration/departments',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Administration.Department.View' },
    loadComponent: () =>
      import('./features/administration/organization/department-management-page.component').then(m => m.DepartmentManagementPageComponent)
  },
  {
    path: 'administration/designations',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Administration.Designation.View' },
    loadComponent: () =>
      import('./features/administration/organization/designation-management-page.component').then(m => m.DesignationManagementPageComponent)
  },
  {
    path: 'administration/system-configuration',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Administration.SystemConfiguration.View' },
    loadComponent: () =>
      import('./features/administration/system-configuration/system-configuration-page.component').then(m => m.SystemConfigurationPageComponent)
  },
  moduleRoute('administration', 'Administration', ['Hospital Management', 'User Management', 'Role Management', 'Permission Management', 'Branch Management', 'Localization']),
  {
    path: 'opd',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/opd/opd-page.component').then(m => m.OpdPageComponent)
  },
  {
    path: 'ipd',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/ipd/ipd-page.component').then(m => m.IpdPageComponent)
  },
  { path: 'emergency', redirectTo: '', pathMatch: 'full' },
  {
    path: 'laboratory',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Laboratory.View' },
    loadComponent: () =>
      import('./features/laboratory/laboratory-page.component').then(m => m.LaboratoryPageComponent)
  },
  {
    path: 'pharmacy',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Pharmacy.View' },
    loadComponent: () =>
      import('./features/pharmacy/pharmacy-page.component').then(m => m.PharmacyPageComponent)
  },
  {path:'allied-care',canActivate:[authGuard,permissionGuard],data:{permission:'Allied.View',workspace:'allied'},loadComponent:()=>import('./features/stores/stores-workspace.component').then(m=>m.StoresWorkspaceComponent)},
  {path:'kitchen',canActivate:[authGuard,permissionGuard],data:{permission:'Allied.Kitchen',workspace:'kitchen'},loadComponent:()=>import('./features/stores/stores-workspace.component').then(m=>m.StoresWorkspaceComponent)},
  {path:'stores',canActivate:[authGuard,permissionGuard],data:{permission:'Stores.View'},loadComponent:()=>import('./features/stores/stores-workspace.component').then(m=>m.StoresWorkspaceComponent)},
  {path:'operation-theatre',canActivate:[authGuard,permissionGuard],data:{permission:'OT.View'},loadComponent:()=>import('./features/surgical/surgical-workspace.component').then(m=>m.SurgicalWorkspaceComponent)},
  {path:'radiology',canActivate:[authGuard,permissionGuard],data:{permission:'Radiology.View',mode:'radiology'},loadComponent:()=>import('./features/phase-five/phase-five-workspace.component').then(m=>m.PhaseFiveWorkspaceComponent)},
  {path:'emergency',canActivate:[authGuard,permissionGuard],data:{permission:'Emergency.View',mode:'emergency'},loadComponent:()=>import('./features/phase-five/phase-five-workspace.component').then(m=>m.PhaseFiveWorkspaceComponent)},
  {path:'revenue',canActivate:[authGuard,permissionGuard],data:{permission:'Billing.View',mode:'revenue'},loadComponent:()=>import('./features/phase-four/phase-four-workspace.component').then(m=>m.PhaseFourWorkspaceComponent)},
  {path:'laboratory-operations',canActivate:[authGuard,permissionGuard],data:{permission:'InpatientCare.View',mode:'laboratory'},loadComponent:()=>import('./features/phase-four/phase-four-workspace.component').then(m=>m.PhaseFourWorkspaceComponent)},
  {
    path: 'billing',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Billing.View' },
    loadComponent: () =>
      import('./features/billing/billing-page.component').then(m => m.BillingPageComponent)
  },
  {
    path: 'inventory',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Inventory.View' },
    loadComponent: () => import('./features/inventory/inventory-page.component').then(m => m.InventoryPageComponent)
  },
  {
    path: 'reports/mis',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Reports.View' },
    loadComponent: () =>
      import('./features/reports/mis-reports-page.component').then(m => m.MisReportsPageComponent)
  },
  {
    path: 'quality',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Reports.View' },
    loadComponent: () =>
      import('./features/quality/quality-indicators-page.component').then(m => m.QualityIndicatorsPageComponent)
  },
  {
    path: 'reports',
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'Reports.View' },
    loadComponent: () =>
      import('./features/reports/reports-insights-page.component').then(m => m.ReportsInsightsPageComponent)
  },
  { path: 'support', canActivate: [authGuard], loadComponent: () => import('./features/support/help-center-page.component').then(m => m.HelpCenterPageComponent) },
  moduleRoute('documentation', 'Documentation', ['User Guides', 'Workflow Manuals', 'Release Notes', 'API Reference']),
  { path: '**', redirectTo: '' }
];

function profileActionRoute(path: string, mode: string): Routes[number] {
  return {
    path,
    canActivate: [authGuard],
    data: { mode },
    loadComponent: () =>
      import('./features/profile/profile-action-page.component').then(m => m.ProfileActionPageComponent)
  };
}

function moduleRoute(path: string, title: string, capabilities: string[]): Routes[number] {
  return {
    path,
    canActivate: [authGuard],
    data: { title, capabilities },
    loadComponent: () =>
      import('./features/workspace/module-workspace-page.component').then(m => m.ModuleWorkspacePageComponent)
  };
}
