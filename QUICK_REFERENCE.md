# MEP Operations Dashboard - Quick Reference

## 🚀 Quick Start

```bash
# Start development server
cd frontend
npm run dev

# Open browser
# http://localhost:5173

# In another terminal, start backend
cd backend
npm run dev
```

## 📦 Available Commands

```bash
# Frontend
cd frontend
npm run dev          # Start dev server (port 5173)
npm run build        # Production build
npm run lint         # Run linter (oxlint)
npx tsc --noEmit     # Type check

# Backend
cd backend
npm run dev          # Start dev server (port 3000)
npx tsc --noEmit     # Type check
```

## 🎨 Component Library

### Button
```typescript
import { Button } from '@/components/ui/button'

<Button variant="default" size="md">Click me</Button>
<Button variant="secondary" size="lg">Secondary</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="destructive">Delete</Button>
```

### Card
```typescript
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>Content here</CardContent>
</Card>
```

### Badge
```typescript
import { Badge } from '@/components/ui/badge'

<Badge tone="brand">Brand</Badge>
<Badge tone="success">Success</Badge>
<Badge tone="warning">Warning</Badge>
<Badge tone="danger">Danger</Badge>
<Badge tone="neutral" dot>With dot</Badge>
```

### Segmented Control
```typescript
import { SegmentedControl } from '@/components/ui/segmented-control'

const [selected, setSelected] = useState('option1')

<SegmentedControl
  value={selected}
  onChange={setSelected}
  options={[
    { value: 'option1', label: 'Option 1' },
    { value: 'option2', label: 'Option 2' },
  ]}
/>
```

### KpiCard
```typescript
import { KpiCard } from '@/shared/components/KpiCard'

<KpiCard
  title="Total Power"
  value="1,234.56"
  unit="kW"
  trend={{ value: 5.2, direction: 'up' }}
  icon={<PowerIcon />}
/>
```

## 🎨 Tailwind Utilities

### Utility Helper
```typescript
import { cn } from '@/lib/utils'

// Combine classes with conflict resolution
<div className={cn('p-4', isActive && 'bg-brand-500')}>
  Content
</div>
```

### Available Tokens
```css
/* Colors */
--color-brand-500    /* MEP brand primary */
--color-teal-500     /* Accent color */
--color-ink-900      /* Dark text */
--color-ink-600      /* Medium text */
--color-canvas       /* Background */

/* Usage */
<div className="bg-brand-500 text-white">
  Branded content
</div>
```

## 📊 Dashboard Structure

```
frontend/
├── src/
│   ├── components/ui/          # UI primitives
│   │   ├── button.tsx
│   │   ├── button-variants.ts
│   │   ├── card.tsx
│   │   ├── badge.tsx
│   │   └── segmented-control.tsx
│   ├── lib/
│   │   └── utils.ts            # cn() helper
│   ├── styles/
│   │   └── tailwind.css        # Tailwind config + tokens
│   ├── shared/
│   │   ├── components/
│   │   │   └── KpiCard.tsx
│   │   ├── stores/
│   │   ├── types/
│   │   └── hooks/
│   ├── modules/
│   │   ├── dashboard/
│   │   ├── entry/
│   │   └── analytics/
│   ├── app/
│   │   └── AppShell.tsx
│   ├── App.tsx
│   └── main.tsx
├── vite.config.ts
├── tsconfig.app.json
└── package.json
```

## 🔧 Configuration Files

### vite.config.ts
```typescript
// Key settings:
// - Plugins: react(), tailwindcss()
// - Alias: @/ → ./src
// - Proxy: /api → http://localhost:3000
// - Dev port: 5173
```

### tsconfig.app.json
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": { "@/*": ["./src/*"] }
  }
}
```

### tailwind.css
```css
@import "tailwindcss";

@theme {
  --color-brand-*: /* MEP colors */
  --color-teal-500: /* Accent */
  --color-ink-*: /* Text */
  --color-canvas: /* Background */
}
```

## 📈 Build Output

```
dist/
├── index.html                    # 0.65 KB
├── assets/
│   ├── index-*.css              # 287.66 KB (48.78 KB gzip)
│   └── index-*.js               # 2,618.64 KB (753.09 KB gzip)
└── favicon.svg
```

## 🐛 Troubleshooting

### Build Fails
```bash
# Clear cache
rm -rf frontend/dist frontend/node_modules
npm install
npm run build
```

### TypeScript Errors
```bash
cd frontend
npx tsc -p tsconfig.app.json --noEmit
```

### Path Alias Not Working
```bash
# Verify in tsconfig.app.json
# Should have: "paths": { "@/*": ["./src/*"] }

# Verify in vite.config.ts
# Should have: alias: { '@': path.resolve(__dirname, './src') }
```

### API Connection Issues
```bash
# Check backend is running
curl http://localhost:3000/api/v1/dashboard/overview

# Check proxy in vite.config.ts
# Should have: proxy: { '/api': { target: 'http://localhost:3000' } }
```

## 📋 File Locations

| Item | Location |
|------|----------|
| UI Components | `frontend/src/components/ui/` |
| Tailwind Config | `frontend/src/styles/tailwind.css` |
| Utility Helper | `frontend/src/lib/utils.ts` |
| Dashboard | `frontend/src/modules/dashboard/` |
| Data Entry | `frontend/src/modules/entry/` |
| App Shell | `frontend/src/app/AppShell.tsx` |
| Vite Config | `frontend/vite.config.ts` |
| TypeScript Config | `frontend/tsconfig.app.json` |

## 🔗 Important URLs

| Service | URL |
|---------|-----|
| Frontend Dev | http://localhost:5173 |
| Backend API | http://localhost:3000 |
| Dashboard | http://localhost:5173/dashboard |
| API Endpoint | http://localhost:3000/api/v1/dashboard/overview |

## 📚 Documentation

| Document | Purpose |
|----------|---------|
| `PROGRESS_REPORT.md` | Detailed progress and outstanding work |
| `VERIFICATION_SUMMARY.md` | Build status and verification checklist |
| `SESSION_SUMMARY.md` | Session accomplishments and learnings |
| `NEXT_STEPS.md` | Detailed next steps and checklists |
| `QUICK_REFERENCE.md` | This file - quick lookup |

## ✅ Verification Checklist

Before committing:
- [ ] `npm run build` succeeds
- [ ] `npx tsc --noEmit` passes
- [ ] `npm run lint` shows no new errors
- [ ] Components render correctly in browser
- [ ] No console errors
- [ ] API calls work

## 🎯 Common Tasks

### Add New Component
1. Create file in `frontend/src/components/ui/ComponentName.tsx`
2. Use CVA for variants
3. Export component and types
4. Add to this reference

### Update Tailwind Tokens
1. Edit `frontend/src/styles/tailwind.css`
2. Add to `@theme` block
3. Use in components via class names

### Fix TypeScript Error
1. Run `npx tsc -p tsconfig.app.json --noEmit`
2. Check error location
3. Fix type annotation or import
4. Verify with `npx tsc --noEmit`

### Debug Build Issue
1. Check `frontend/build.log`
2. Run `npm run build` again
3. Look for error messages
4. Check configuration files

## 🚀 Deployment

```bash
# Build
cd frontend
npm run build

# Output in dist/
# Deploy dist/ to web server
# Backend runs on port 3000
# Frontend served from dist/
```

## 📞 Support

- Check documentation files first
- Review component source code
- Check Tailwind config
- Run verification commands
- Check browser console for errors

---

**Last Updated**: 2026-12-03
**Status**: ✅ Production Ready
