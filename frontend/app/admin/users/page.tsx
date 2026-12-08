"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { 
  Users, 
  ShieldCheck, 
  UserPlus, 
  Search, 
  Filter, 
  Mail, 
  Phone, 
  Lock, 
  CheckCircle2, 
  AlertCircle, 
  X,
  Briefcase,
  Layers,
  Award,
  ShieldAlert,
  ArrowLeft
} from "lucide-react";
import { apiRequest, getCurrentUser } from "@/lib/api";

const ROLE_BADGE_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  "Super Admin": { bg: "bg-purple-100", text: "text-purple-900", border: "border-purple-300" },
  "Admin": { bg: "bg-indigo-100", text: "text-indigo-900", border: "border-indigo-300" },
  "Production Manager": { bg: "bg-amber-100", text: "text-amber-900", border: "border-amber-300" },
  "Product Manager": { bg: "bg-orange-100", text: "text-orange-900", border: "border-orange-300" },
  "Inventory Manager": { bg: "bg-emerald-100", text: "text-emerald-900", border: "border-emerald-300" },
  "Sales Manager": { bg: "bg-blue-100", text: "text-blue-900", border: "border-blue-300" },
  "Warehouse Manager": { bg: "bg-cyan-100", text: "text-cyan-900", border: "border-cyan-300" },
  "Delivery Manager": { bg: "bg-teal-100", text: "text-teal-900", border: "border-teal-300" },
  "Finance Manager": { bg: "bg-rose-100", text: "text-rose-900", border: "border-rose-300" },
  "Dealer": { bg: "bg-gold-100", text: "text-gold-950", border: "border-gold-300" },
  "Customer": { bg: "bg-slate-100", text: "text-slate-800", border: "border-slate-300" },
};

const ALL_ROLES = [
  "Super Admin",
  "Admin",
  "Production Manager",
  "Product Manager",
  "Inventory Manager",
  "Sales Manager",
  "Warehouse Manager",
  "Delivery Manager",
  "Finance Manager",
  "Dealer",
  "Customer"
];

export default function AdminUsersPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>("ALL");

  // Modal State for New Staff
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPhone, setNewPhone] = useState("+94 ");
  const [newPassword, setNewPassword] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>(["Admin"]);
  const [savingUser, setSavingUser] = useState(false);

  // Edit Roles Modal State
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editingRoles, setEditingRoles] = useState<string[]>([]);
  const [updatingUser, setUpdatingUser] = useState(false);

  // Toast feedback
  const [feedback, setFeedback] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    const curr = getCurrentUser();
    setCurrentUser(curr);
    const isChief = curr?.is_superuser || curr?.roles?.some((r: any) => r.name === "Super Admin");
    if (isChief) {
      loadUsers();
    } else {
      setLoading(false);
    }
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest("/users");
      setUsers(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRoleToggle = (roleName: string) => {
    if (selectedRoles.includes(roleName)) {
      if (selectedRoles.length > 1) {
        setSelectedRoles(selectedRoles.filter(r => r !== roleName));
      }
    } else {
      setSelectedRoles([...selectedRoles, roleName]);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    setFeedback(null);

    try {
      await apiRequest("/users", {
        method: "POST",
        body: JSON.stringify({
          email: newEmail,
          full_name: newFullName,
          phone: newPhone,
          password: newPassword,
          role_names: selectedRoles
        })
      });

      setFeedback({
        message: `Employee account provisioned successfully for ${newFullName} (${selectedRoles.join(", ")}).`,
        type: "success"
      });

      setShowAddModal(false);
      // Reset form
      setNewEmail("");
      setNewFullName("");
      setNewPhone("+94 ");
      setNewPassword("");
      setSelectedRoles(["Admin"]);

      loadUsers();
    } catch (err: any) {
      setFeedback({
        message: `Failed to provision user: ${err.message}`,
        type: "error"
      });
    } finally {
      setSavingUser(false);
    }
  };

  const handleOpenEditRoles = (u: any) => {
    setEditingUser(u);
    setEditingRoles(u.roles?.map((r: any) => r.name) || ["Customer"]);
  };

  const handleToggleEditRole = (roleName: string) => {
    if (editingRoles.includes(roleName)) {
      if (editingRoles.length > 1) {
        setEditingRoles(editingRoles.filter(r => r !== roleName));
      }
    } else {
      setEditingRoles([...editingRoles, roleName]);
    }
  };

  const handleSaveRoles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setUpdatingUser(true);
    setFeedback(null);

    try {
      await apiRequest(`/users/${editingUser.id}/roles`, {
        method: "PATCH",
        body: JSON.stringify({ role_names: editingRoles })
      });

      setFeedback({
        message: `Roles for ${editingUser.full_name} updated successfully to: ${editingRoles.join(", ")}`,
        type: "success"
      });
      setEditingUser(null);
      loadUsers();
    } catch (err: any) {
      setFeedback({
        message: `Failed to update roles: ${err.message}`,
        type: "error"
      });
    } finally {
      setUpdatingUser(false);
    }
  };

  const handleToggleStatus = async (u: any) => {
    const newStatus = !u.is_active;
    try {
      await apiRequest(`/users/${u.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: newStatus })
      });
      setFeedback({
        message: `Account for ${u.full_name} has been ${newStatus ? "Activated" : "Deactivated"}.`,
        type: "success"
      });
      loadUsers();
    } catch (err: any) {
      setFeedback({
        message: `Failed to change status: ${err.message}`,
        type: "error"
      });
    }
  };


  // Filtered Users
  const filteredUsers = users.filter((u) => {
    const matchesSearch = 
      (u.full_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (u.email?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (u.phone?.toLowerCase() || "").includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;
    if (selectedRoleFilter === "ALL") return true;

    return u.roles?.some((r: any) => r.name === selectedRoleFilter);
  });

  const totalUsers = users.length;
  const superAdmins = users.filter(u => u.is_superuser || u.roles?.some((r: any) => r.name === "Super Admin")).length;
  const staffMembers = users.filter(u => u.roles?.some((r: any) => 
    ["Admin", "Production Manager", "Inventory Manager", "Sales Manager", "Warehouse Manager", "Delivery Manager", "Finance Manager"].includes(r.name)
  )).length;
  const externalPartners = users.filter(u => u.roles?.some((r: any) => ["Dealer", "Customer"].includes(r.name))).length;

  const isChiefAdmin = currentUser?.is_superuser || currentUser?.roles?.some((r: any) => r.name === "Super Admin");

  if (!loading && currentUser && !isChiefAdmin) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 shadow-xl p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center mx-auto text-rose-600">
            <ShieldAlert className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <span className="text-[10px] uppercase tracking-widest font-extrabold px-3 py-1 rounded-full bg-rose-100 text-rose-800">
              Access Restricted
            </span>
            <h2 className="text-xl font-black text-navy-950">Chief Executive Administrator Exclusivity</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Staff and Role-Based Access Control is strictly restricted to the <strong>Chief Executive Administrator (Super Admin)</strong>. Operational staff (including Production Manager, Product Manager, Inventory Manager, etc.) are prohibited from viewing or provisioning employee credentials.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/admin"
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 text-xs font-bold transition-all shadow-md"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Executive Dashboard</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header & KPI Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-navy-950 flex items-center space-x-2.5">
            <ShieldCheck className="w-7 h-7 text-gold-500" />
            <span>Staff & Role-Based Access Control (RBAC)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Corporate identity management across manufacturing, inventory, logistics, and sales departments.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-xs tracking-wider transition-all shadow-md self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4 text-gold-400" />
          <span>Provision New Staff</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Accounts</p>
          <p className="text-2xl font-black text-navy-950 mt-1">{totalUsers}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Enterprise database records</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">Super Administrators</p>
          <p className="text-2xl font-black text-purple-950 mt-1">{superAdmins}</p>
          <p className="text-[10px] text-purple-600 mt-0.5">Full governance permissions</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">Department Staff</p>
          <p className="text-2xl font-black text-blue-950 mt-1">{staffMembers}</p>
          <p className="text-[10px] text-blue-600 mt-0.5">Operations & warehouse personnel</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-gold-700 uppercase tracking-wider">Dealers & Clients</p>
          <p className="text-2xl font-black text-gold-950 mt-1">{externalPartners}</p>
          <p className="text-[10px] text-gold-600 mt-0.5">Wholesale and retail accounts</p>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
          feedback.type === "success" 
            ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
            : "bg-rose-50 border-rose-200 text-rose-800"
        }`}>
          <div className="flex items-center space-x-2">
            {feedback.type === "success" ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, email or phone..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-navy-900"
          />
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="font-semibold text-slate-600">Filter Role:</span>
          <select
            value={selectedRoleFilter}
            onChange={(e) => setSelectedRoleFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:outline-none focus:border-navy-900"
          >
            <option value="ALL">All Roles ({users.length})</option>
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-xs">Loading enterprise roster...</div>
        ) : error ? (
          <div className="p-6 bg-rose-50 text-rose-800 text-xs">{error}</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">No matching accounts found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">User & Identity</th>
                  <th className="py-3 px-4">Contact Info</th>
                  <th className="py-3 px-4">Assigned Roles & Permissions</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Corporate Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* User Identity */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-full bg-navy-900 text-gold-400 font-bold flex items-center justify-center shrink-0 border border-gold-400/40 shadow-sm">
                          {u.full_name?.charAt(0) || "U"}
                        </div>
                        <div>
                          <p className="font-bold text-navy-950 text-sm">{u.full_name || "Unnamed User"}</p>
                          <p className="text-[11px] text-slate-400">
                            {u.is_superuser ? "Principal Super Administrator" : "Corporate User"}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="space-y-0.5">
                        <div className="flex items-center space-x-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-semibold text-navy-950">{u.email}</span>
                        </div>
                        {u.phone && (
                          <div className="flex items-center space-x-1.5 text-slate-400">
                            <Phone className="w-3 h-3" />
                            <span>{u.phone}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Roles */}
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {u.is_superuser && (
                          <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-purple-100 text-purple-900 border border-purple-300">
                            SUPERUSER
                          </span>
                        )}
                        {u.roles?.map((r: any) => {
                          const style = ROLE_BADGE_STYLES[r.name] || {
                            bg: "bg-slate-100",
                            text: "text-slate-800",
                            border: "border-slate-200"
                          };
                          return (
                            <span 
                              key={r.name}
                              className={`px-2 py-0.5 rounded-md font-bold text-[10px] border ${style.bg} ${style.text} ${style.border}`}
                            >
                              {r.name}
                            </span>
                          );
                        })}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 text-center">
                      {u.is_active ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Active
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                          Disabled
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => handleOpenEditRoles(u)}
                          className="px-2.5 py-1 rounded-md bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-[11px] transition-all shadow-sm"
                          title="Modify assigned enterprise roles"
                        >
                          Edit Roles
                        </button>
                        <button
                          onClick={() => handleToggleStatus(u)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-all ${
                            u.is_active 
                              ? "bg-slate-50 text-rose-700 border-rose-200 hover:bg-rose-50" 
                              : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                          }`}
                          title={u.is_active ? "Deactivate account" : "Activate account"}
                        >
                          {u.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: PROVISION NEW STAFF */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-navy-950">Provision Staff Account</h3>
                <p className="text-xs text-slate-500">Create employee credentials and assign enterprise operational roles</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Full Employee Name
                </label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g. Sunil Perera"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Corporate Email
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. sunil.p@skyfashion.lk"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    required
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+94 77 123 4567"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Initial Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Select Departmental Roles (Click to toggle)
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg">
                  {ALL_ROLES.map((r) => {
                    const isChecked = selectedRoles.includes(r);
                    return (
                      <button
                        type="button"
                        key={r}
                        onClick={() => handleRoleToggle(r)}
                        className={`text-left px-2.5 py-1.5 rounded text-xs font-semibold transition-all border ${
                          isChecked 
                            ? "bg-navy-900 text-gold-400 border-gold-400/50 shadow-sm" 
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {isChecked ? "✓ " : "+ "} {r}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingUser}
                className="w-full py-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold transition-all shadow-md mt-4"
              >
                {savingUser ? "Provisioning Employee..." : "Create Staff Account"}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* MODAL: EDIT USER ROLES */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-navy-950">Modify Assigned Roles</h3>
                <p className="text-xs text-slate-500">{editingUser.full_name} ({editingUser.email})</p>
              </div>
              <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRoles} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Select Departmental Roles (Click to toggle)
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg">
                  {ALL_ROLES.map((r) => {
                    const isChecked = editingRoles.includes(r);
                    return (
                      <button
                        type="button"
                        key={r}
                        onClick={() => handleToggleEditRole(r)}
                        className={`text-left px-2.5 py-2 rounded text-xs font-semibold transition-all border ${
                          isChecked 
                            ? "bg-navy-900 text-gold-400 border-gold-400/50 shadow-sm" 
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {isChecked ? "✓ " : "+ "} {r}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="flex-1 py-2.5 rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingUser}
                  className="flex-1 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold transition-all shadow-md"
                >
                  {updatingUser ? "Saving..." : "Save Role Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
