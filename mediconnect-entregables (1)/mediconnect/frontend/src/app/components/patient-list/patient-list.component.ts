import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Patient } from '../../models/patient.model';
import { PatientService } from '../../services/patient.service';

/**
 * Componente que lista los pacientes registrados consumiendo el
 * PatientService. Standalone component (Angular >= 15) para simplificar
 * el bootstrap del modulo demo.
 */
@Component({
  selector: 'app-patient-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './patient-list.component.html'
})
export class PatientListComponent implements OnInit {

  patients: Patient[] = [];
  loading = false;
  errorMessage: string | null = null;

  constructor(private patientService: PatientService) {}

  ngOnInit(): void {
    this.loadPatients();
  }

  loadPatients(): void {
    this.loading = true;
    this.errorMessage = null;

    this.patientService.getAll().subscribe({
      next: (data) => {
        this.patients = data;
        this.loading = false;
      },
      error: (err) => {
        this.errorMessage = err.message;
        this.loading = false;
      }
    });
  }

  deletePatient(id?: number): void {
    if (!id) {
      return;
    }
    if (!confirm('¿Confirma que desea eliminar este paciente?')) {
      return;
    }
    this.patientService.delete(id).subscribe({
      next: () => this.loadPatients(),
      error: (err) => (this.errorMessage = err.message)
    });
  }
}
