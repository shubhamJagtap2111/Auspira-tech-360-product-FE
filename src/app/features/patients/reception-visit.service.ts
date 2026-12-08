import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiResponse } from '../../core/auth/auth.models';
import { ApiClientService } from '../../core/http/api-client.service';

export type ReceptionVisitType = 'WALK_IN' | 'NEW_CONSULTATION' | 'FOLLOW_UP';

export interface ReceptionSlot {
  slotId: string | null;
  doctorId: string;
  doctorName: string;
  departmentName: string;
  startsAt: string;
  consultationFee: number;
  today: boolean;
  timeZone?: string;
}

export interface ReceptionDoctor {
  doctorId: string;
  doctorName: string;
}

export interface ReceptionVisitRequest {
  commandId: string;
  patientId: string;
  slotId?: string;
  doctorId?: string;
  startsAt?: string;
  visitType: ReceptionVisitType;
}

export interface ReceptionVisitResult {
  appointmentId: string;
  reference: string;
  tokenNumber: string | null;
  startsAt: string;
}

@Injectable({ providedIn: 'root' })
export class ReceptionVisitService {
  private readonly api = inject(ApiClientService);

  doctors(): Promise<ApiResponse<ReceptionDoctor[]>> {
    return firstValueFrom(this.api.get<ApiResponse<ReceptionDoctor[]>>('/booking/reception/doctors'));
  }

  slots(doctorId: string): Promise<ApiResponse<ReceptionSlot[]>> {
    return firstValueFrom(this.api.get<ApiResponse<ReceptionSlot[]>>(`/booking/reception/slots?doctorId=${encodeURIComponent(doctorId)}`));
  }

  save(request: ReceptionVisitRequest): Promise<ApiResponse<ReceptionVisitResult>> {
    return firstValueFrom(this.api.post<ApiResponse<ReceptionVisitResult>>('/booking/reception/visits', request));
  }
}
