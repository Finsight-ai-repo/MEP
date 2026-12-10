# Design System Audit - Rounded Corners Standardization

## 🎯 Strategic Objective
Implement consistent, subtle rounded corners (8px) across the entire MEP dashboard for a **professional, cohesive** appearance.

## 📊 Current State Analysis

### Tailwind Components (✅ Updated)
- Button: `rounded-lg` (8px) ✅
- Card: `rounded-xl` (12px) ✅
- Badge: `rounded-lg` (8px) ✅
- SegmentedControl: `rounded-xl` (12px) container, `rounded-lg` (8px) buttons ✅

### MUI Components (❌ Needs Update)
- Card: Default MUI border radius (4px) - **TOO SHARP**
- LinearProgress: `borderRadius: 3` (3px) - **TOO SHARP**
- Chip: Default MUI border radius (16px) - **TOO ROUNDED**
- Alert: Default MUI border radius (4px) - **TOO SHARP**
- Table: No border radius - **SHARP CORNERS**
- Bar Chart: `radius={[5, 5, 0, 0]}` (5px) - **INCONSISTENT**

### Specific Issues Found

#### 1. DashboardVisuals.tsx
```tsx
// ❌ MUI Cards - default 4px
<Card sx={{ height: '100%' }}>

// ❌ LinearProgress - 3px
sx={{ height: 6, borderRadius: 3, mt: 0.4 }}

// ❌ Chips - 16px (too rounded)
<Chip size="small" color={color} variant={...} label={...} />

// ❌ Bar Charts - 5px (inconsistent)
<Bar dataKey="energy" radius={[5, 5, 0, 0]}>

// ❌ Alerts - default 4px
<Alert severity="success">
```

#### 2. KpiCard.tsx
```tsx
// ❌ Trend badge - rounded-full (50%)
className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset',

// ❌ Glow effect - rounded-full
className={cn('pointer-events-none absolute -right-10 -top-10 size-28 rounded-full blur-2xl',
```

#### 3. Tank Gauge (TankSiteCard)
```tsx
// ❌ Tank border - 8px/4px (inconsistent)
borderRadius: '8px 8px 4px 4px',
```

## 🎨 Design System Standard

### Rounded Corner Scale
```
xs:  2px   (minimal, rarely used)
sm:  4px   (sharp, form inputs)
md:  6px   (subtle, secondary elements)
lg:  8px   ← PRIMARY STANDARD
xl:  12px  (cards, containers)
2xl: 16px  (large containers)
full: 50%  (badges, dots, indicators)
```

### Application Rules

| Component Type | Radius | Use Case |
|---|---|---|
| **Buttons** | 8px (lg) | Primary actions |
| **Cards** | 12px (xl) | Content containers |
| **Badges** | 8px (lg) | Status indicators |
| **Chips** | 8px (lg) | Tags, filters |
| **Progress bars** | 4px (sm) | Thin bars |
| **Alerts** | 8px (lg) | Notifications |
| **Inputs** | 6px (md) | Form fields |
| **Modals** | 12px (xl) | Dialogs |
| **Dots/Indicators** | 50% (full) | Circular elements |
| **Charts** | 8px (lg) | Bar tops |

## 🔧 Implementation Plan

### Phase 1: MUI Component Overrides (Priority: HIGH)
Update `frontend/src/App.tsx` MUI theme:

```typescript
const theme = createTheme({
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: '12px', // 12px = xl
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: '8px', // 8px = lg
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: '8px', // 8px = lg
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          borderRadius: '4px', // 4px = sm
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderRadius: '0px', // Tables stay sharp
        },
      },
    },
  },
})
```

### Phase 2: DashboardVisuals.tsx Updates (Priority: HIGH)
Update all chart radius values:

```typescript
// Bar charts
<Bar dataKey="energy" radius={[8, 8, 0, 0]}>

// Progress bars
sx={{ height: 6, borderRadius: 4, mt: 0.4 }}

// Chips
<Chip size="small" color={color} sx={{ borderRadius: '8px' }} />
```

### Phase 3: KpiCard.tsx Updates (Priority: MEDIUM)
Update badge and glow styling:

```typescript
// Trend badge - keep rounded-full for badges
className={cn('rounded-lg px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset',

// Glow effect - keep rounded-full (decorative)
className={cn('pointer-events-none absolute -right-10 -top-10 size-28 rounded-full blur-2xl',
```

### Phase 4: Tank Gauge Updates (Priority: MEDIUM)
Standardize tank border radius:

```typescript
// Tank container
borderRadius: '8px 8px 4px 4px', // Top 8px, bottom 4px
```

### Phase 5: Other Components (Priority: LOW)
- GlobalFilterBar
- PageHeader
- StatusBadge
- LoadingState
- All entry form components

## 📋 Checklist

### MUI Theme Updates
- [ ] Card: 12px
- [ ] Chip: 8px
- [ ] Alert: 8px
- [ ] LinearProgress: 4px
- [ ] Button: 8px (if using MUI buttons)
- [ ] TextField: 6px (if using MUI inputs)
- [ ] Dialog: 12px (if using MUI modals)

### Component-Specific Updates
- [ ] DashboardVisuals.tsx - All charts and progress bars
- [ ] KpiCard.tsx - Badges and indicators
- [ ] TankSiteCard - Tank gauge borders
- [ ] GlobalFilterBar - Input fields
- [ ] PageHeader - Container styling
- [ ] All entry forms - Input fields

### Visual Verification
- [ ] Dashboard loads without errors
- [ ] All cards have consistent 12px radius
- [ ] All buttons have 8px radius
- [ ] All badges have 8px radius
- [ ] Progress bars have 4px radius
- [ ] Charts have 8px radius on bars
- [ ] No sharp corners on interactive elements
- [ ] Professional, cohesive appearance

## 🎯 Expected Outcome

**Before**: Mixed rounded corners (4px, 5px, 8px, 12px, 16px, 50%) - looks inconsistent
**After**: Standardized (4px for thin elements, 8px for primary, 12px for containers, 50% for dots) - looks professional

## 📊 Impact Assessment

| Area | Impact | Effort |
|------|--------|--------|
| Visual Consistency | HIGH | Medium |
| Professional Appearance | HIGH | Low |
| User Experience | MEDIUM | Low |
| Code Maintainability | MEDIUM | Medium |
| Performance | NONE | None |

## 🚀 Rollout Strategy

1. **Update MUI theme** (5 min)
2. **Update DashboardVisuals** (10 min)
3. **Update KpiCard** (5 min)
4. **Update Tank Gauge** (5 min)
5. **Visual verification** (10 min)
6. **Build and test** (5 min)

**Total Time**: ~40 minutes

---

**Status**: Ready for implementation
**Priority**: HIGH
**Complexity**: LOW
**Risk**: MINIMAL (visual only, no functional changes)
