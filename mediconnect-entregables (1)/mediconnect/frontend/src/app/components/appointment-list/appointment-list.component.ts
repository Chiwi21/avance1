import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin } from 'rxjs';
import { Appointment, AppointmentStatus } from '../../models/appointment.model';
import { Patient } from '../../models/patient.model';
import { Doctor } from '../../models/doctor.model';
import { MedicalService } from '../../services/medical.service';
import { PatientService } from '../../services/patient.service';

/**
 * Componente que lista las citas medicas registradas. Como el endpoint de
 * citas solo devuelve patientId/doctorId (no hay llaves foraneas fisicas
 * entre microservicios), este componente cruza esa informacion en el
 * cliente consultando tambien Patient Service y Medical Service (doctores)
 * para mostrar nombres legibles en la tabla.
 */
@Component({
  selector: 'app-appointment-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './appointment-list.component.html'
})
export class AppointmentListComponent implements OnInit {

  appointments: Appointment[] = [];
  patientsById = new Map<number, Patient>();
  doctorsById = new Map<number, Doctor>();

  loading = false;
  errorMessage: string | null = null;

  constructor(
    private medicalService: MedicalService,
    private patientService: PatientService
  ) {}

  ngOnInit(): void {
    this.loadAppointments();
  }

  loadAppointments(): void {
    this.loading = true;
    this.errorMessage = null;

    // Se cargan citas, pacientes y medicos en paralelo, y se combinan
    // cuando las tres peticiones terminan.
    forkJoin({
      appointments: this.medicalService.getAllAppointments(),
      patients: this.patientService.getAll(),
      doctors: this.medicalService.getAllDoctors()
    }).subscribe({
      next: ({ appointments, patients, doctors }) => {
        this.appointments = appointments;
        this.patientsById = new Map(patients.map((p) => [p.id as number, p]));
        this.doctorsById = new Map(doctors.map((d) => [d.id as number, d]));
        this.loading = false;
      },
      error: (err) => {
        this.errorMessage = err.message;
        this.loading = false;
      }
    });
  }

  patientName(patientId: number): string {
    const patient = this.patientsById.get(patientId);
    return patient ? `${patient.firstName} ${patient.lastName}` : `Paciente #${patientId}`;
  }

  doctorName(doctorId: number): string {
    const doctor = this.doctorsById.get(doctorId);
    return doctor ? `Dr(a). ${doctor.firstName} ${doctor.lastName}` : `Medico #${doctorId}`;
  }

  statusBadgeClasses(status?: AppointmentStatus): string {
    switch (status) {
      case 'CONFIRMED':
        return 'bg-blue-100 text-blue-700';
      case 'COMPLETED':
        return 'bg-green-100 text-green-700';
      case 'CANCELLED':
        return 'bg-red-100 text-red-700';
      case 'SCHEDULED':
      default:
        return 'bg-amber-100 text-amber-700';
    }
  }

  cancelAppointment(id?: number): void {
    if (!id) {
      return;
    }
    if (!confirm('¿Confirma que desea cancelar esta cita?')) {
      return;
    }
    this.medicalService.updateAppointmentStatus(id, 'CANCELLED').subscribe({
      next: () => this.loadAppointments(),
      error: (err) => (this.errorMessage = err.message)
    });
  }

  deleteAppointment(id?: number): void {
    if (!id) {
      return;
    }
    if (!confirm('¿Confirma que desea eliminar esta cita?')) {
      return;
    }
    this.medicalService.deleteAppointment(id).subscribe({
      next: () => this.loadAppointments(),
      error: (err) => (this.errorMessage = err.message)
    });
  }
}
