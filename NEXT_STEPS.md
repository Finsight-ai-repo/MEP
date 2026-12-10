# MEP Operations Dashboard - Next Steps

## 🎯 Immediate Actions (Today)

### 1. Start Development Server
```bash
cd frontend
npm run dev
```
Then open `http://localhost:5173` in your browser to verify:
- Dashboard loads without errors
- Building selector works (SegmentedControl)
- KpiCard displays correctly
- No console errors
- Layout looks reasonable

### 2. Verify Backend Connection
```bash
# In another terminal
cd backend
npm run dev
```
Check that API calls work:
- `GET /api/v1/dashboard/overview?dateFrom=2026-11-01&dateTo=2026-11-30`
- Should return power, UPS, tank, and equipment data

### 3. Test Building Views
In the dashboard, select each building:
- [ ] HYDRB.B - Verify power breakdown and UPS groups
- [ ] HYDRB.D - Verify power breakdown and UPS groups
- [ ] HYDRB.E - Verify power breakdown, UPS groups, and feeder chart
- [ ] Combined view - Verify all metrics display

## 🎨 UI/UX Refinement (Next Phase)

### Step 1: Gather 21st.dev Components
The user requested a "senior UI/UX and product-manager quality" design using 21st.dev components.

**Action**: Provide exact component source code or URLs for:
- [ ] Navigation/sidebar (e.g., vertical nav, collapsible sections)
- [ ] Header/top bar (e.g., breadcrumbs, user menu)
- [ ] Card/panel containers (e.g., elevated cards, bordered sections)
- [ ] Form inputs (e.g., text input, select, date picker)
- [ ] Data table (e.g., sortable columns, pagination)
- [ ] Chart wrappers (e.g., responsive containers)
- [ ] Modals/dialogs
- [ ] Tooltips/popovers

**Note**: The tool could not fetch 21st.dev component pages directly. You'll need to:
1. Visit https://21st.dev/components
2. Select desired components
3. Copy the source code
4. Paste into `frontend/src/components/ui/`
5. Adapt to MEP tokens (brand colors, spacing, etc.)

### Step 2: Migrate Core Sections
Priority order for UI migration:

1. **AppShell** (`frontend/src/app/AppShell.tsx`)
   - Replace MUI Box/Stack with Tailwind
   - Use new sidebar component from 21st.dev
   - Maintain current navigation structure

2. **GlobalFilterBar** (`frontend/src/shared/components/GlobalFilterBar.tsx`)
   - Migrate to Tailwind
   - Use new form inputs from 21st.dev
   - Keep floating bar design

3. **PageHeader** (`frontend/src/shared/components/PageHeader.tsx`)
   - Migrate to Tailwind
   - Use new header component from 21st.dev
   - Maintain gradient accent

4. **Dashboard Panels** (`frontend/src/modules/dashboard/DashboardVisuals.tsx`)
   - Migrate MUI Card to new card component
   - Update chart containers
   - Ensure responsive layout

5. **Data Entry Forms** (`frontend/src/modules/entry/`)
   - Migrate form inputs to 21st.dev components
   - Update table styling
   - Maintain form validation

### Step 3: Dark Mode Implementation
Choose one approach:

**Option A: Tailwind-native (Recommended)**
```typescript
// In App.tsx
const [isDark, setIsDark] = useState(false)

useEffect(() => {
  if (isDark) {
    document.documentElement.classList.add('dark')
  } else {
    document.documentElement.classList.remove('dark')
  }
}, [isDark])
```

**Option B: CSS Variables**
```css
/* In tailwind.css */
:root {
  --color-bg: white;
  --color-text: black;
}

:root.dark {
  --color-bg: black;
  --color-text: white;
}
```

**Option C: MUI Theme Sync**
```typescript
// Read MUI theme and apply to Tailwind
const { palette } = useTheme()
useEffect(() => {
  document.documentElement.classList.toggle('dark', palette.mode === 'dark')
}, [palette.mode])
```

## 🔧 Technical Improvements

### Performance Optimization
If bundle size becomes an issue:

```typescript
// vite.config.ts - Add code splitting
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'recharts': ['recharts'],
          'ag-grid': ['ag-grid-react', 'ag-grid-community'],
          'mui': ['@mui/material', '@mui/icons-material'],
          'vendor': ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
})
```

### Accessibility Improvements
Add keyboard navigation to SegmentedControl:

```typescript
// In segmented-control.tsx
const handleKeyDown = (e: React.KeyboardEvent) => {
  const items = Array.from(containerRef.current?.querySelectorAll('button') || [])
  const currentIndex = items.indexOf(e.currentTarget as HTMLButtonElement)
  
  if (e.key === 'ArrowRight' && currentIndex < items.length - 1) {
    (items[currentIndex + 1] as HTMLButtonElement).focus()
  } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
    (items[currentIndex - 1] as HTMLButtonElement).focus()
  }
}
```

## 📚 Documentation

### Component API Reference
Each component should have:
- Props interface
- Usage examples
- Variant showcase
- Accessibility notes

Example:
```typescript
/**
 * Button component with CVA variants
 * 
 * @example
 * <Button variant="primary" size="lg">Click me</Button>
 * 
 * @accessibility
 * - Supports keyboard focus
 * - Includes focus ring
 * - Respects prefers-reduced-motion
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(...)
```

### Storybook Setup (Optional)
For component library documentation:
```bash
npm install -D storybook @storybook/react @storybook/addon-essentials
npx storybook init
```

## 🧪 Testing Checklist

### Visual Testing
- [ ] Dashboard loads at http://localhost:5173
- [ ] All building views render correctly
- [ ] Tank cards display with correct colors and ordering
- [ ] Power and UPS charts render
- [ ] Responsive layout works at 320px, 768px, 1024px, 1440px
- [ ] Dark mode toggle works (if implemented)

### Functional Testing
- [ ] Building selector changes view
- [ ] Date range filter works
- [ ] API calls complete without errors
- [ ] Data updates when filters change
- [ ] No console errors or warnings

### Browser Testing
- [ ] Chrome/Edge (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Mobile Safari (iOS)
- [ ] Chrome Mobile (Android)

## 📋 Deployment Checklist

Before deploying to production:

- [ ] All visual tests pass
- [ ] No console errors
- [ ] Performance acceptable (Lighthouse score > 80)
- [ ] Accessibility score > 90
- [ ] Dark mode works correctly
- [ ] All building views tested
- [ ] API endpoints verified
- [ ] Database connections stable
- [ ] Error handling tested
- [ ] Loading states display correctly

## 🚀 Deployment Commands

```bash
# Build frontend
cd frontend
npm run build

# Build backend (if needed)
cd ../backend
npm run build

# Start production server
npm start

# Verify deployment
curl http://localhost:3000/api/v1/dashboard/overview?dateFrom=2026-11-01&dateTo=2026-11-30
```

## 📞 Troubleshooting

### Build Fails
```bash
# Clear cache and rebuild
rm -rf frontend/node_modules frontend/dist
npm install
npm run build
```

### TypeScript Errors
```bash
# Check for type issues
cd frontend
npx tsc -p tsconfig.app.json --noEmit
```

### Linting Warnings
```bash
# Run linter
npm run lint

# Fix auto-fixable issues
npx oxlint --fix
```

### API Connection Issues
```bash
# Check backend is running
curl http://localhost:3000/api/v1/dashboard/overview

# Check proxy in vite.config.ts
# Should have: proxy: { '/api': { target: 'http://localhost:3000' } }
```

## 📞 Questions?

Refer to:
1. `PROGRESS_REPORT.md` - What was done and why
2. `VERIFICATION_SUMMARY.md` - Current status and metrics
3. Component source files in `frontend/src/components/ui/`
4. Tailwind config in `frontend/src/styles/tailwind.css`

---

**Ready to continue?** Start with the development server and visual verification!
