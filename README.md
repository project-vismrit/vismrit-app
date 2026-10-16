# React + TypeScript + Vite + Convex Boilerplate

A minimal, clean starter project configured with **React, TypeScript, Vite, and Convex**.

---

## 📁 Folder Structure

```text
├── convex/                       # Convex backend functions & schema
│   ├── _generated/               # CLI-managed type bindings
│   ├── lib/                      # Backend helpers
│   ├── auth.ts                   # Auth placeholder
│   ├── schema.ts                 # Database schema
│   └── users.ts                  # Example query and mutation
├── src/                          # Frontend React application
│   ├── assets/                   # Static assets & icons
│   ├── components/               # Shared UI components
│   ├── features/                 # Feature-based modules (e.g. users)
│   ├── hooks/                    # Reusable React hooks
│   ├── lib/                      # Client setup (convex.ts, utils.ts)
│   ├── pages/                    # Route pages (HomePage, UsersPage)
│   ├── routes/                   # Routing configuration
│   ├── styles/                   # Styling & theme variables
│   ├── App.tsx                   # ConvexProvider & BrowserRouter
│   └── main.tsx                  # React entry point
├── .env.local.example            # Environment variables template
├── .gitignore                    # Git ignore configuration
├── index.html                    # HTML entry point
├── package.json                  # Dependencies & scripts
├── tsconfig.json                 # TypeScript configuration
└── vite.config.ts                # Vite configuration
```

---

## 🛠️ Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run Convex development deployment
npm run convex:dev

# 3. Start Vite dev server
npm run dev
```

---

## ⚡ Basic Usage

### Query & Mutation Example

```ts
// convex/users.ts
import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const get = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("users").collect();
  },
});

export const create = mutation({
  args: { name: v.string(), email: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db.insert("users", { name: args.name, email: args.email });
  },
});
```

```tsx
// React Component
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";

export function Users() {
  const users = useQuery(api.users.get);
  const createUser = useMutation(api.users.create);

  return (
    <div>
      <button onClick={() => createUser({ name: "Alex", email: "alex@example.com" })}>
        Add User
      </button>
      <ul>
        {users?.map(u => <li key={u._id}>{u.name} - {u.email}</li>)}
      </ul>
    </div>
  );
}
```
