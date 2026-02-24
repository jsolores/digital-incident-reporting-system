# Digital Incident Reporting System 

## File Organization
```
digital-incident-report/
  app/
    (marketing)/report/page.tsx          # Public student incident report form
    (protected)/reports/page.tsx         # Admin incident reports dashboard
    api/student-report/route.ts          # Student report submission endpoint
  components/
    layout/Sidebar.tsx                   # This is the temp sidebar on the one I created
    ui/ConfirmDialog.tsx                 # Reusable confirm dialog
    ui/Modal.tsx                         # Reusable modal component
    ui/Input.tsx                         # Reusable input component
    reports/                             # 9 core report components
      IncidentReportDialog.tsx           # Multi-step incident creation/edit form
      IncidentReportsTable.tsx           # Admin incident table with sorting/filtering
      BrokenItemsTable.tsx               # Damaged items tracking table
      ReportsTab.tsx                     # Main tab interface
      ReportsPageClient.tsx              # Protected page wrapper
      StudentIncidentReportForm.tsx      # Public student-facing form
      ReportsHeaderActions.tsx           # "New Report" button
      ReportsStatCard.tsx                # Stats card component
      DoughnutPlaceholder.tsx            # Chart placeholder
  lib/
    actions/
      incidentReports.ts                 # Core server actions (add/edit/delete/status)
      brokenItems.ts                     # Broken items queries
      inventory.ts                       # Inventory queries
```

### Database Schema

**incident_reports**
```sql
- id: UUID (primary key)
- user_id: UUID (foreign key → auth.users)
- name: TEXT
- student_no: TEXT
- location: TEXT
- incident_date: TIMESTAMP
- incident_type: TEXT
- description: TEXT
- status: TEXT (Pending, In Review, Resolved)
- damaged_items: JSONB (array of {item_id, quantity, notes})
- created_at: TIMESTAMP
- updated_at: TIMESTAMP
```

**broken_items**
```sql
- id: UUID (primary key)
- incident_id: UUID (foreign key → incident_reports)
- inventory_item_id: UUID (foreign key → inventory_items)
- quantity_damaged: INTEGER
- notes: TEXT
- created_at: TIMESTAMP
```

**inventory_items**
```sql
- id: UUID (primary key)
- name: TEXT
- description: TEXT
- quantity: INTEGER (current available stock)
- created_at: TIMESTAMP
- updated_at: TIMESTAMP
```

### Environment Variables
Add/verify these
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
STUDENT_REPORT_OWNER_USER_ID=student_or_shared_user_uuid  # User ID for public submissions
```

### Row Level Security (RLS)

**incident_reports** — Authenticated users see only their own records
```sql
CREATE POLICY "Users can view own incidents"
ON incident_reports FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create incidents"
ON incident_reports FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own incidents"
ON incident_reports FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own incidents"
ON incident_reports FOR DELETE
USING (auth.uid() = user_id);
```

**broken_items** — Accessible to users who own the incident
```sql
CREATE POLICY "Access via incident owner"
ON broken_items FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM incident_reports
    WHERE id = broken_items.incident_id
    AND user_id = auth.uid()
  )
);

CREATE POLICY "Insert via incident owner"
ON broken_items FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM incident_reports
    WHERE id = broken_items.incident_id
    AND user_id = auth.uid()
  )
);

CREATE POLICY "Update via incident owner"
ON broken_items FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM incident_reports
    WHERE id = broken_items.incident_id
    AND user_id = auth.uid()
  )
);

CREATE POLICY "Delete via incident owner"
ON broken_items FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM incident_reports
    WHERE id = broken_items.incident_id
    AND user_id = auth.uid()
  )
);
```

**inventory_items** — All authenticated users can read; admins only can modify
```sql
CREATE POLICY "Everyone can view inventory"
ON inventory_items FOR SELECT
USING (true);  -- Adjust if you need admin-only access

CREATE POLICY "Admins can modify inventory"
ON inventory_items FOR ALL
USING (auth.jwt() ->> 'role' = 'admin');  -- Adjust based on your role setup
```

Created incident report table in supabase
```
create table if not exists public.incident_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '',
  student_no text not null default '',
  course_code text not null default '',
  instructor text not null default '',
  designation text not null default '',
  date_time timestamptz not null,
  location text not null default '',
  contact_detail text not null default '',
  witness text not null default '',
  description text not null default '',
  injury_details text not null default '',
  emergency_personnel text not null default '',
  emergency_response text not null default '',
  reported_by text not null default '',
  damaged_items jsonb not null default '[]'::jsonb,
  damage_count integer not null default 0,
  status text not null default 'Pending',
  created_at timestamptz not null default now()
);
```

## Features

- When incidents are added/edited/deleted, inventory quantities automatically adjust
- Uses delta calculation to handle add/edit/delete correctly
- Prevents overselling by capping damaged quantity to available stock
- Deleting incident removes row from UI immediately
- Background refresh updates broken_items table without blocking user
- Cancelled/failed operations roll back automatically
- Damaged item quantity field allows natural typing
- Enforces min=1, max=remaining stock on blur
- Stock limit displayed to user in real-time
- 4-step incident creation: Personal Info → Details → Description → Response
- Damaged items section with inventory picker and quantity input
- Form validation prevents submission with errors
- Sortable table (Date: Most Recent/Oldest)
- Filterable by status (All/Pending/In Review/Resolved)
- Paginated (8 items per page)
- Inline edit, print, delete actions
- Color-coded status badges
