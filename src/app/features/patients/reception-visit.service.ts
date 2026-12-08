import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiResponse } from '../../core/auth/auth.models';
import { ApiClientService } from '../../core/http/api-client.service';

export type ReceptionVisitType = 'WALK_IN' | 'NEW_CONSULTATION' | 'FOLLOW_UP';

export interface ReceptionSlot {
  slotId: string;
  doctorId: string;
  doctorName: string;
  departmentName: string;
  startsAt: string;
  consultationFee: number;
  today: boolean;
}

export interface ReceptionVisitRequest {
  commandId: string;
  patientId: string;
  slotId: string;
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

  slots(): Promise<ApiResponse<ReceptionSlot[]>> {
    return firstValueFrom(this.api.get<ApiResponse<ReceptionSlot[]>>('/booking/reception/slots'));
  }

  save(request: ReceptionVisitRequest): Promise<ApiResponse<ReceptionVisitResult>> {
    return firstValueFrom(this.api.post<ApiResponse<ReceptionVisitResult>>('/booking/reception/visits', request));
  }
}
