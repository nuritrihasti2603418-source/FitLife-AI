import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  aggregateActivitiesByDate,
  bearingDegrees,
  compassDirectionIndo,
  estimateCaloriesKcal,
  estimateDistanceKm,
  estimateDurationMinutes,
  getTodayDateKey,
  haversineDistanceMeters,
  isValidEmergencyPhone,
  parseHealthBridgeExport,
  sanitizeTelHref,
} from '../calculations';
import { computeCareAccess, locationSourceLabel, roleLabel } from '../careLabels';
import { DIRTY_DOZEN_CASES } from '../../../firestore.rules.test';
import type { CaregiverPermission, PatientProfile } from '../../types/fitlife';

describe('FitLife Calculations & Safe Zone Math', () => {
  it('computes stride distance, calories, and duration consistently', () => {
    const dist = estimateDistanceKm(1000, 170);
    assert.equal(dist, 0.7);
    assert.equal(estimateCaloriesKcal(1000, 65), 40);
    assert.equal(estimateDurationMinutes(190), 2);
  });

  it('computes Haversine distance, bearing, and Indonesian compass directions', () => {
    // Same coordinate => 0 m
    assert.equal(haversineDistanceMeters(-6.2, 106.8, -6.2, 106.8), 0);

    // ~111 km per degree latitude northward
    const northDist = haversineDistanceMeters(-6.2, 106.8, -6.19, 106.8);
    assert.ok(northDist > 1050 && northDist < 1150);

    const degNorth = bearingDegrees(-6.2, 106.8, -6.19, 106.8);
    assert.equal(compassDirectionIndo(degNorth), 'Utara');

    const degEast = bearingDegrees(-6.2, 106.8, -6.2, 106.81);
    assert.equal(compassDirectionIndo(degEast), 'Timur');
  });

  it('parses valid Health Connect JSON and CSV exports and rejects invalid inputs', () => {
    const today = getTodayDateKey();
    const jsonRows = parseHealthBridgeExport(
      JSON.stringify([{ dateKey: today, steps: 4200, durationMinutes: 45 }]),
      'health_connect'
    );
    assert.equal(jsonRows.length, 1);
    assert.equal(jsonRows[0].steps, 4200);

    const csvRows = parseHealthBridgeExport(
      `date,steps,durationMinutes\n${today},3100,32`,
      'apple_healthkit'
    );
    assert.equal(csvRows.length, 1);
    assert.equal(csvRows[0].steps, 3100);

    assert.throws(() => parseHealthBridgeExport('', 'health_connect'));
    assert.throws(() => parseHealthBridgeExport('invalid-csv-row', 'health_connect'));
  });

  it('aggregates daily activities by date key for requested window', () => {
    const today = getTodayDateKey();
    const aggregated = aggregateActivitiesByDate(
      [
        {
          id: 'a1',
          patientId: 'pt_1',
          ownerId: 'u1',
          authorizedUids: ['u1'],
          dateKey: today,
          steps: 1200,
          distanceKm: 0.84,
          caloriesKcal: 48,
          durationMinutes: 14,
          activityType: 'walk',
          source: 'manual_input',
          validationStatus: 'verified_manual',
          notes: '',
        },
        {
          id: 'a2',
          patientId: 'pt_1',
          ownerId: 'u1',
          authorizedUids: ['u1'],
          dateKey: today,
          steps: 800,
          distanceKm: 0.56,
          caloriesKcal: 32,
          durationMinutes: 9,
          activityType: 'walk',
          source: 'session_timer',
          validationStatus: 'verified_manual',
          notes: '',
        },
      ],
      7
    );
    assert.equal(aggregated.length, 7);
    const todayBucket = aggregated[aggregated.length - 1];
    assert.equal(todayBucket.dateKey, today);
    assert.equal(todayBucket.steps, 2000);
    assert.equal(todayBucket.distanceKm, 1.4);
  });
});

describe('Security Sanitization & RBAC Access Controls', () => {
  it('validates emergency phone numbers and strips unsafe characters from tel: URIs', () => {
    assert.equal(isValidEmergencyPhone('+62 812-3456-7890'), true);
    assert.equal(isValidEmergencyPhone('08123456789'), true);
    assert.equal(isValidEmergencyPhone('123'), false);
    assert.equal(isValidEmergencyPhone('javascript:alert(1)'), false);
    assert.equal(isValidEmergencyPhone('0812;postd=999'), false);

    assert.equal(sanitizeTelHref('+62 812-3456-7890'), 'tel:+6281234567890');
    assert.equal(sanitizeTelHref('javascript:alert(1)'), '#');
    assert.equal(sanitizeTelHref('0812;123#'), 'tel:0812123#');
  });

  it('enforces granular RBAC permissions for non-owner caregivers while granting owner full access', () => {
    const patient: PatientProfile = {
      patientId: 'pt_owner',
      ownerId: 'uid_owner',
      authorizedUids: ['uid_owner', 'uid_cg'],
      fullName: 'Ibu Sari',
      birthYear: 1952,
      conditionNotes: '',
      mobilityLevel: 'assisted',
      dailyStepTarget: 3500,
      doctorScheduleNote: '',
      inviteCode: 'FL-ABC123',
    };

    const ownerAccess = computeCareAccess(patient, 'uid_owner', null);
    assert.equal(ownerAccess.isOwner, true);
    assert.equal(ownerAccess.canManageSafeZone, true);
    assert.equal(ownerAccess.canViewReports, true);

    const limitedPerm: CaregiverPermission = {
      id: 'pt_owner_uid_cg',
      patientId: 'pt_owner',
      ownerId: 'uid_owner',
      memberUid: 'uid_cg',
      canViewActivity: true,
      canEditRoutine: false,
      canWriteCareLog: true,
      canViewLocation: false,
      canManageSafeZone: false,
      canTriggerSOS: true,
      canViewReports: false,
      canUseAI: false,
      authorizedUids: ['uid_owner', 'uid_cg'],
    };

    const cgAccess = computeCareAccess(patient, 'uid_cg', limitedPerm);
    assert.equal(cgAccess.isOwner, false);
    assert.equal(cgAccess.canEditRoutine, false);
    assert.equal(cgAccess.canViewLocation, false);
    assert.equal(cgAccess.canManageSafeZone, false);
    assert.equal(cgAccess.canViewReports, false);
    assert.equal(cgAccess.canUseAI, false);
    assert.equal(cgAccess.canTriggerSOS, true);

    assert.equal(locationSourceLabel('browser_geolocation'), 'GPS Browser');
    assert.equal(locationSourceLabel('manual_checkin'), 'Check-In Manual');
    assert.equal(roleLabel('caregiver'), 'Caregiver');
  });

  it('verifies Dirty Dozen specification coverage and Firestore rules invariants', () => {
    assert.equal(DIRTY_DOZEN_CASES.length, 12);
    const rulesSource = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    assert.ok(rulesSource.includes('allow read, write: if false;'));
    assert.ok(rulesSource.includes('allow list: if false;'));
    assert.ok(rulesSource.includes('request.auth.token.email_verified == true'));
    assert.ok(rulesSource.includes("existing().status != 'resolved'"));
    assert.ok(rulesSource.includes(".data.status != 'revoked'"));
  });
});
