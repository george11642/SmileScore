<!-- 007cd9cb-3219-462e-99d4-c2973dd4db31 593aa618-9c71-476a-8392-cf80a30702fc -->
# Routine & Customization UX Improvements

## High Priority Improvements

### 1. Improve Empty State with Clear CTAs

**File**: `mobile/screens/RoutinesScreen.tsx`

- Replace basic "No active routines" message with engaging empty state
- Add "Create Your First Routine" button
- Link to analysis screen or routine templates
- Add helpful illustration or icon
- Show example routine preview

### 2. Fix Routine Set Creation Flow

**File**: `mobile/screens/RoutineCustomizationScreen.tsx`

- Redesign modal to have clear two-step or single-screen flow
- Step 1: Choose type (Daily/Weekly) - sets the type clearly
- Step 2: Enter name (pre-filled based on type but editable)
- Or: Single screen with prominent type selector + name field
- Remove confusion between buttons and text input

### 3. Add Routine Deletion Capability

**File**: `mobile/screens/RoutineCustomizationScreen.tsx`

- Add delete button in routine set selector (for custom routines)
- Add confirmation dialog before deletion
- Handle both user_routines (deactivate) and custom_routines (delete)
- Show visual feedback after deletion
- Reload routines after deletion

### 4. Show Routine Context on Tasks

**File**: `mobile/screens/RoutinesScreen.tsx`

- Add small badge or subtle text showing which routine each task belongs to
- Show routine name below task name (smaller, muted text)
- Help users understand task organization
- Consider color-coding by routine

### 5. Improve Add Task Flow with AI Preview

**File**: `mobile/screens/RoutineCustomizationScreen.tsx`

- Add "Generate with AI" button next to text input (instead of auto-generation)
- Show generated task preview before adding
- Allow editing generated task before confirming
- Add "Use as-is" and "Edit" buttons in preview
- Make AI generation optional, not automatic

## Medium Priority Improvements

### 6. Add Drag-to-Reorder for Tasks

**File**: `mobile/screens/RoutineCustomizationScreen.tsx`

- Implement drag handles on tasks
- Use react-native-draggable-flatlist or similar
- Save task order to database
- Visual feedback during drag
- Persist order in customized_tasks

### 7. Add Routine Duplication

**File**: `mobile/screens/RoutineCustomizationScreen.tsx`

- Add "Duplicate" button/action in routine selector
- Create copy with "(Copy)" suffix
- Allow renaming during duplication
- Copy all tasks and settings
- Save as new custom routine

### 8. Visual Distinction Between Template and Custom Routines

**File**: `mobile/screens/RoutineCustomizationScreen.tsx`

- Add badge showing "Template" vs "Custom"
- Different styling for template vs custom routines
- Add "Convert to Custom" option for templates
- Visual indicator in routine selector

### 9. Better Weekly Task Visibility

**File**: `mobile/screens/RoutinesScreen.tsx`

- Add "This Week" section or filter toggle
- Show weekly tasks in dedicated section
- Add day indicators for weekly tasks
- Show progress for weekly tasks

### 10. Improve Task Management UI

**File**: `mobile/screens/RoutineCustomizationScreen.tsx`

- Default view: Show task name + time (if set) + delete (if custom)
- Expand to show: frequency, optional toggle, time picker
- Make time picker collapsible (not always visible)
- Better visual hierarchy

### 11. Analysis-Based Routine Features (High Priority)

**Files**:

- `mobile/screens/RoutinesScreen.tsx`
- `mobile/screens/RoutineCustomizationScreen.tsx`
- `mobile/screens/AnalysisDetailScreen.tsx`

**Features**:

- Add visual badge/indicator for analysis-based routines
- Add "View Source Analysis" link/button in routine customization
- Show original analysis score in routine context
- Link routines back to their source analysis
- Store analysis_id in user_routines when created from analysis

### 12. Analysis-Based Routine Features (Medium Priority)

**Files**:

- `mobile/screens/RoutinesScreen.tsx`
- `mobile/screens/RoutineCustomizationScreen.tsx`

**Features**:

- Group/filter routines by source type (Analysis, Template, Custom)
- Show analysis concerns that led to routine creation
- Enhanced routine health with analysis baseline comparison
- Display which concerns each routine addresses

### 13. Analysis-Based Routine Features (Low Priority)

**Files**:

- `mobile/screens/AnalysisDetailScreen.tsx`
- `mobile/screens/RoutinesScreen.tsx`

**Features**:

- Analysis detail screen showing created routines
- Smart suggestions based on analysis age (e.g., "Your analysis is 30 days old, consider a new one")
- Visual timeline connecting analysis → routine → progress
- Show routine effectiveness over time since analysis

## Implementation Order

### Phase 1: Critical UX Fixes (High Priority)

1. Improve empty state with CTAs
2. Fix routine set creation flow
3. Add routine deletion
4. Show routine context on tasks
5. Improve add task flow with AI preview
6. Analysis-based routine features (High Priority) - badges, view source, analysis score

### Phase 2: Enhanced Functionality (Medium Priority)

7. Add drag-to-reorder for tasks
8. Add routine duplication
9. Visual distinction template vs custom
10. Better weekly task visibility
11. Improve task management UI
12. Analysis-based routine features (Medium Priority) - grouping, concerns, health baseline

### Phase 3: Advanced Features (Low Priority)

13. Analysis-based routine features (Low Priority) - timeline, analysis age suggestions, effectiveness tracking

## Technical Considerations

- Maintain backward compatibility with existing routines
- Ensure proper error handling for all new features
- Add loading states for async operations
- Maintain Pro tier restrictions where applicable
- Test on both iOS and Android
- Ensure database migrations if schema changes needed

### To-dos

- [ ] Fix loadRoutines query to include 'id' field so routine selector buttons work
- [ ] Fix TextInput styling and visibility for custom task name entry
- [ ] Replace Alert.prompt with cross-platform Modal for new routine set creation
- [ ] Implement proper custom_routines table creation for new routine sets
- [ ] Update saveCustomizations to handle both user_routines and custom_routines
- [ ] Add proper error handling and user feedback for all operations