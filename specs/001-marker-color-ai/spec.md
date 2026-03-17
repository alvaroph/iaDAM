# Feature Specification: Local AI Marker Color Classifier

**Feature Branch**: `001-marker-color-ai`
**Created**: 2026-03-12
**Status**: Draft
**Input**: User description: "Aplicación que utiliza una inteligencia artificial ejecutada en local para identificar el color de rotuladores a partir de fotografías. El usuario toma una foto del rotulador y el sistema intenta clasificar su color. Si la predicción es incorrecta o el sistema no tiene suficiente información, el usuario podrá indicar manualmente el color correcto, permitiendo que el modelo vaya aprendiendo y mejorando progresivamente con el uso mediante reentrenamiento local."

## Assumptions

- The app runs on a mobile device (the phrase "takes a photo" implies a camera-equipped device).
- The system classifies markers into a fixed vocabulary of standard colors (e.g., red, blue,
  green, yellow, orange, purple, black, brown, pink, white, grey). Free-form color naming is
  out of scope for the initial version.
- Each photo contains exactly one marker; multi-marker photos are out of scope.
- "Not enough information" means the model confidence score falls below a configurable
  threshold (default: 70%).
- Local retraining is triggered manually by the user, not automatically after each correction.
- All data (photos, labels, model weights) is stored exclusively on the user's device.
- **The app ships with no pre-trained model.** The user must complete a guided initial
  labeling session (bootstrapping) before any classification feature is available.
- Data export, backup, and cross-device transfer are explicitly out of scope. A user who
  reinstalls or changes devices must complete the onboarding labeling flow again.

---

## Clarifications

### Session 2026-03-12

- Q: What is the initial model state when the app is first installed? → A: App starts with
  no model; user must complete a guided initial labeling session before any classification works.
- Q: Can users delete or correct mislabeled training samples from their history? → A: Users
  can delete individual training samples from history (one by one).
- Q: Can users export and import their training data for backup or device transfer? → A: Data
  is permanently device-bound; no export or transfer supported (explicitly out of scope).

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Guided Initial Labeling / Model Bootstrap (Priority: P1)

On first launch the app has no trained model. The user is guided through an onboarding flow
where they photograph a set of markers and assign a color label to each photo. Once the minimum
number of labeled samples is reached, the user triggers an initial training run. After training
completes the app moves into normal operation mode and classification is available.

**Why this priority**: Without a bootstrapped model no other feature is usable. This story is
the prerequisite gate for the entire application. It must be completed exactly once per
device install.

**Independent Test**: Can be fully tested by simulating a fresh install, walking through the
onboarding labeling flow, triggering the initial training run, and verifying that the
classification screen becomes accessible afterward.

**Acceptance Scenarios**:

1. **Given** the app is launched for the first time with no existing model, **When** the
   home screen loads, **Then** the user is presented with an onboarding flow explaining that
   labeling is required before classification is available.
2. **Given** the onboarding flow is active, **When** the user photographs a marker and selects
   its color from the vocabulary, **Then** the sample is saved and the progress counter
   (e.g., "8 of 15 samples collected") updates.
3. **Given** the user has reached the minimum required number of labeled samples, **When**
   they initiate the initial training run, **Then** training begins and progress is shown.
4. **Given** the initial training run completes successfully, **When** the user is returned to
   the home screen, **Then** the classification feature is unlocked and the onboarding flow
   does not appear again.
5. **Given** the user closes the app mid-onboarding before reaching the minimum samples,
   **When** they reopen the app, **Then** the onboarding flow resumes from where they left off
   and previously saved samples are preserved.

---

### User Story 2 - Color Identification from Photo (Priority: P2)

With a bootstrapped model available, a user picks up a marker and wants to know its color.
They open the app, take a photo of the marker, and the system immediately classifies its color,
displaying the result along with a confidence indicator. If confidence is high enough, the
user accepts the result and continues.

**Why this priority**: This is the primary value proposition of the application once
bootstrapping is done. It is the flow the user will invoke most frequently.

**Independent Test**: Can be fully tested (after bootstrapping) by taking a photo of a marker
with a known color and verifying the system returns a correct classification with a confidence
indicator within 3 seconds.

**Acceptance Scenarios**:

1. **Given** a bootstrapped model exists and the user points the camera at a single marker,
   **When** they capture the photo, **Then** the system displays a color classification and a
   confidence level within 3 seconds.
2. **Given** the system confidence is at or above the threshold, **When** the classification
   is displayed, **Then** no correction prompt is shown and the user can accept or dismiss.
3. **Given** the system confidence is below the threshold, **When** the classification is
   displayed, **Then** the system explicitly prompts the user to confirm or provide the correct
   color.
4. **Given** the user has no internet connection, **When** they capture a photo, **Then** the
   classification completes successfully using the on-device model.

---

### User Story 3 - Manual Correction and Feedback (Priority: P3)

A user receives a classification they know is wrong, or is prompted because the system's
confidence is low. They select the correct color from the available color vocabulary and submit
it. The correction is saved as a labeled training sample for future model improvement.

**Why this priority**: Without a correction mechanism, user trust erodes and the system cannot
improve beyond the initial bootstrap model.

**Independent Test**: Can be fully tested by simulating a wrong/low-confidence prediction,
verifying the correction UI is reachable, the user can select a color, and the correction is
stored locally.

**Acceptance Scenarios**:

1. **Given** a classification result is displayed, **When** the user triggers the "Correct"
   action, **Then** a list of all supported colors is presented for selection.
2. **Given** the correction UI is open, **When** the user selects a color and confirms,
   **Then** the photo and selected color are saved together as a labeled training sample on
   the device.
3. **Given** the user submits a correction, **When** the result screen updates, **Then** the
   corrected color is shown as the confirmed label alongside the original prediction.
4. **Given** the system prompts for confirmation due to low confidence, **When** the user
   confirms the displayed color without changes, **Then** that photo-label pair is also saved
   as a positive training sample.

---

### User Story 4 - Model Retraining and Improvement (Priority: P4)

After accumulating several corrections, the user initiates a local retraining session. The
model updates itself using the stored training samples. On subsequent uses, predictions reflect
the accumulated learning, achieving higher accuracy over time for the user's specific marker set.

**Why this priority**: This closes the learning loop. The app delivers value at P2 and P3
before retraining is ever performed.

**Independent Test**: Can be fully tested by pre-loading labeled training samples, triggering
retraining, and verifying that predictions for previously misclassified markers improve after
the process completes.

**Acceptance Scenarios**:

1. **Given** at least the minimum required number of new training samples exist, **When** the
   user navigates to the training section and initiates retraining, **Then** the system starts
   the process and shows progress to the user.
2. **Given** retraining completes, **When** the user returns to classification, **Then** the
   updated model is immediately active with no restart required.
3. **Given** the model has been retrained with corrections, **When** the user classifies a
   marker that was previously corrected, **Then** the new prediction reflects the learned label.
4. **Given** a retraining attempt fails (e.g., insufficient samples or a processing error),
   **When** the failure occurs, **Then** the system displays an informative message explaining
   the reason and the previous model remains active and unchanged.

---

### Edge Cases

- What happens when the photo is blurry, poorly lit, or the marker is partially obscured?
  The system MUST treat this as a low-confidence situation and prompt for manual input rather
  than returning a false high-confidence prediction.
- What happens if the user attempts to retrain with fewer samples than the minimum threshold?
  The system MUST block the attempt, explain the requirement, and indicate how many more
  corrections are needed.
- What happens if the device runs out of storage while saving training samples?
  The system MUST detect the failure, notify the user, and NOT corrupt the existing model or
  sample history.
- What if conflicting labels exist for visually similar photos?
  The system stores all corrections as provided. A warning is shown if the same photo receives
  multiple conflicting labels across sessions.
- What if the user abandons the onboarding labeling flow mid-session?
  The app MUST resume the onboarding flow on next launch, preserving all samples already
  collected. Classification remains unavailable until bootstrapping is complete.
- What if the initial training run fails during onboarding?
  The system MUST notify the user with an actionable message and allow them to retry without
  losing their labeled samples.
- What if the user deletes training samples that were used to build the current active model?
  The active model is NOT automatically updated. The user must retrain to reflect the
  deletion. The system MUST display a visual indicator when the current model was trained
  on samples that have since been deleted.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On first launch, the system MUST present a guided onboarding flow that collects
  labeled photo samples before any classification feature is accessible.
- **FR-002**: System MUST enforce a minimum number of labeled samples before the initial
  training run (and any subsequent retraining) is permitted.
- **FR-003**: System MUST classify the color of a marker from a photograph using an on-device
  AI model with no network dependency (available after bootstrapping).
- **FR-004**: System MUST display a confidence indicator alongside every color prediction.
- **FR-005**: System MUST prompt the user for manual input when the model confidence falls
  below a configurable threshold (default: 70%).
- **FR-006**: Users MUST be able to correct any prediction by selecting the true color from
  the supported color vocabulary.
- **FR-007**: System MUST save each corrected or confirmed photo-label pair as a training
  sample stored locally on the device.
- **FR-008**: System MUST allow users to trigger local model retraining using accumulated
  training samples.
- **FR-009**: All classification, storage, and retraining operations MUST execute entirely
  on-device without any network requests.
- **FR-010**: System MUST support a color vocabulary of at least 11 standard colors covering
  common marker sets.
- **FR-011**: System MUST retain the previous model version as a functional fallback if
  retraining fails or produces degraded accuracy.
- **FR-012**: Users MUST be able to view their history of corrections and training samples.
- **FR-013**: Users MUST be able to delete individual training samples from their history.
  Deletion MUST NOT automatically retrain the model; the user must trigger retraining
  separately to reflect the removal.

### Key Entities

- **Marker Photo**: A captured or imported image of a single marker; carries image data,
  capture timestamp, and source (camera or gallery).
- **Color Prediction**: The model's output for a given photo; includes the predicted color
  label and the associated confidence score.
- **Color Label**: A named color from the supported vocabulary; may be system-predicted or
  user-confirmed.
- **Training Sample**: A pairing of (Marker Photo, confirmed Color Label) used to improve the
  model; tracks confirmation source (user-corrected, user-confirmed, onboarding-labeled) and
  whether it was collected during the initial bootstrap phase.
- **Color Vocabulary**: The fixed list of supported color names the system can classify and
  present as correction options.
- **Model Version**: A snapshot of the AI model; tracks version identifier, training date,
  number of samples used, and whether it is currently active.
- **Bootstrap Session**: Represents the state of the initial onboarding labeling flow; tracks
  total samples collected, minimum target, and completion status.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user can complete the onboarding labeling flow and have a working
  classifier in under 10 minutes.
- **SC-002**: Users receive a color classification within 3 seconds of capturing a photo
  (after bootstrapping is complete).
- **SC-003**: After providing 20 or more corrections for a given color, prediction accuracy
  for that color reaches at least 85% on subsequent classifications.
- **SC-004**: All features (onboarding, classify, correct, retrain) operate fully without any
  internet connection.
- **SC-005**: A user can complete a correction — from receiving a wrong prediction to
  submitting the right color — in 3 or fewer interactions.
- **SC-006**: Local model retraining completes in under 5 minutes on a standard mid-range
  device with up to 500 training samples.
- **SC-007**: After retraining with user corrections, overall prediction accuracy improves by
  at least 10 percentage points compared to the pre-correction baseline on the user's marker
  set.
- **SC-008**: The system correctly surfaces low-confidence situations (below the threshold)
  in 100% of cases, ensuring users are never silently shown an unreliable result.
