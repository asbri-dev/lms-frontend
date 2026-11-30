import { useEffect, useState, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import { API_BASE_URL } from "../../../config/api";
import { FileSpreadsheet, Image as ImageIcon,Loader2  } from "lucide-react";


/* ─── Helpers ─── */
const getLocation = (id = "") => {
  if (id.startsWith("AREP")) return "Palakkad";
  if (id.startsWith("AREC")) return "Chittoor";
  return "Unknown";
};

const formatDate = (val) => {
  if (!val) return "—";
  if (val.includes("T")) {
    const d = new Date(val);
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }
  return val;
};
const parseDate = (dateStr) => {
  if (!dateStr) return null;

  const months = {
    Jan: 0,
    Feb: 1,
    Mar: 2,
    Apr: 3,
    May: 4,
    Jun: 5,
    Jul: 6,
    Aug: 7,
    Sep: 8,
    Oct: 9,
    Nov: 10,
    Dec: 11,
  };

  const [day, month, year] = dateStr.split("-");

  return new Date(Number(year), months[month], Number(day));
};
 const format=(val)=> {  
    if(val==="cl")return "Casual Leave";
    if(val==="ml")return "Medical Leave";
    if(val==="earlyOut")return "Early Out";
    if(val==="lateIn")return "Late In";
    return val;};

const STATUS_STYLE = {
  Pending:   "bg-amber-100 text-amber-700",
  Approved:  "bg-green-100 text-green-700",
  Rejected:  "bg-red-100 text-red-700",
  Withdrawn: "bg-gray-100 text-gray-500",
  P:         "bg-amber-100 text-amber-700",
  A:         "bg-green-100 text-green-700",
  R:         "bg-red-100 text-red-700",
  W:         "bg-gray-100 text-gray-500",
};

const STATUS_LABEL = { P: "Pending", A: "Approved", R: "Rejected", W: "Withdrawn" };

const LOC_STYLE = {
  Palakkad: "bg-green-100 text-green-700",
  Chittoor: "bg-orange-100 text-orange-700",
  Unknown:  "bg-gray-100 text-gray-500",
};

const TYPE_STYLE = {
  Leave:      "bg-purple-100 text-purple-700",
  Permission: "bg-blue-100 text-blue-700",
  OD:         "bg-yellow-100 text-yellow-700",
  CO:        "bg-green-100 text-green-700",
};

const DETAILS_STYLE = {
  "Casual Leave": "bg-purple-100 text-purple-700",
  "Medical Leave": "bg-blue-100 text-blue-700",
  "Early Out": "bg-yellow-100 text-yellow-700",
  "Late In": "bg-red-100 text-red-700",
};

const APPROVE_API = {
  Leave:      "/approveLeaves",
  Permission: "/approvePr",
  OD:         "/appRejRevOd",
  CO:        "/approveCompOff",
};





const resolveStatus = (s) => STATUS_LABEL[s] || s || "Unknown";

/* ─── Badge ─── */
const Badge = ({ label, style }) => (
  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${style}`}>{label}</span>
);

/* ─── Section Header ─── */
const SectionHeader = ({ label, count }) => (
  <div className="flex items-center gap-3 mb-3">
    <span className="text-sm font-semibold text-gray-700">{label}</span>
    <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{count}</span>
    <div className="flex-1 border-t border-gray-200" />
  </div>
);

/* ─── Skeleton ─── */
const Skeleton = ({ count = 6 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="border rounded-xl p-4 animate-pulse space-y-3">
        <div className="flex justify-between">
          <div className="h-4 bg-gray-200 rounded w-1/2" />
          <div className="h-5 bg-gray-100 rounded w-16" />
        </div>
        <div className="h-3 bg-gray-100 rounded w-1/3" />
        <div className="h-8 bg-gray-100 rounded" />
        <div className="flex gap-2">
          <div className="flex-1 h-7 bg-gray-200 rounded-lg" />
          <div className="flex-1 h-7 bg-gray-100 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);
/* ════════════════════════════════════════
   LEAVE CARD
════════════════════════════════════════ */
const LeaveCard = ({ item, onAction, actionLoadingId }) => {
  const id      = `leave-${item.employeeId}-${item.leaveFrom}`;
  const loc     = getLocation(item.employeeId || item.empId);
  const loading = actionLoadingId === id;

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 hover:border-indigo-200 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-gray-800">{item.empName || item.employeeId}</span>
            <Badge label={loc} style={LOC_STYLE[loc]} />
            <Badge label="Leave" style={TYPE_STYLE.Leave} />
          </div>
          <div className="text-xs text-gray-400 mt-0.5">{item.employeeId || item.empId}</div>
        </div>
        <Badge label={resolveStatus(item.status)} style={STATUS_STYLE[item.status] || "bg-gray-100 text-gray-500"} />
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-500">
        <div><span className="text-gray-400">From: </span>{formatDate(item.leaveFrom)}</div>
        <div><span className="text-gray-400">To: </span>{formatDate(item.leaveTo)}</div>
        {item.typeOfLeave && (
          <div className="col-span-2"><span className="text-gray-400">Type: </span>{item.typeOfLeave}</div>
        )}

      </div>
      

      {item.reasonForLeave && (
        <div className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
          <span className="text-gray-400">Reason: </span>{item.reasonForLeave}
        </div>
      )}

      <div className="flex gap-2 pt-1 border-t border-gray-100">
        <button
          onClick={() => onAction(item, "Leave", "Approved", id)}
          disabled={loading}
          className="flex-1 text-xs font-medium py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          {loading ? "..." : "✓ Approve"}
        </button>
        <button
          onClick={() => onAction(item, "Leave", "Rejected", id)}
          disabled={loading}
          className="flex-1 text-xs font-medium py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
        >
          {loading ? "..." : "✕ Reject"}
        </button>
      </div>
    </div>
  );
};

/* ════════════════════════════════════════
   PERMISSION CARD
════════════════════════════════════════ */
const PermissionCard = ({ item, onAction, actionLoadingId }) => {
  const id      = `perm-${item.empId}-${item.Date}`;
  const loc     = getLocation(item.empId);
  const loading = actionLoadingId === id;

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 hover:border-indigo-200 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-gray-800">{item.empName || item.empId}</span>
            <Badge label={loc} style={LOC_STYLE[loc]} />
            <Badge label="Permission" style={TYPE_STYLE.Permission} />
          </div>
          <div className="text-xs text-gray-400 mt-0.5">{item.empId}</div>
        </div>
        <Badge label={resolveStatus(item.status)} style={STATUS_STYLE[item.status] || "bg-gray-100 text-gray-500"} />
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-500">
        <div><span className="text-gray-400">Date: </span>{formatDate(item.Date)}</div>
        {item.permissionType && (
          <div><span className="text-gray-400">Type: </span>{item.permissionType}</div>
        )}
      </div>

      {item.reasonForPermission && (
        <div className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
          <span className="text-gray-400">Reason: </span>{item.reasonForPermission}
        </div>
      )}

      <div className="flex gap-2 pt-1 border-t border-gray-100">
        <button
          onClick={() => onAction(item, "Permission", "Approved", id)}
          disabled={loading}
          className="flex-1 text-xs font-medium py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          {loading ? "..." : "✓ Approve"}
        </button>
        <button
          onClick={() => onAction(item, "Permission", "Rejected", id)}
          disabled={loading}
          className="flex-1 text-xs font-medium py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
        >
          {loading ? "..." : "✕ Reject"}
        </button>
      </div>
    </div>
  );
};




/* ════════════════════════════════════════
   OD CARD
════════════════════════════════════════ */
const ODCard = ({ item, onAction, actionLoadingId, onDownload,downloadingFile }) => {
  const id = `od-${item.empId}-${item.onDutyFrom}`;
  const loc = getLocation(item.empId);
  const loading = actionLoadingId === id;

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 hover:border-indigo-300 hover:shadow-sm transition-all">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-gray-800 truncate">
              {item.empName || item.empId}
            </span>
            <Badge label={loc} style={LOC_STYLE[loc]} />
            <Badge label="OD" style={TYPE_STYLE.OD} />
          </div>
          <div className="text-xs text-gray-400 mt-0.5">{item.empId}</div>
        </div>

        <Badge
          label={resolveStatus(item.status)}
          style={STATUS_STYLE[item.status] || "bg-gray-100 text-gray-500"}
        />
      </div>

      {/* Date Range */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="bg-gray-50 rounded-lg px-3 py-2">
          <span className="text-gray-400 block mb-0.5">From</span>
          <span className="text-gray-700 font-medium">{formatDate(item.onDutyFrom)}</span>
        </div>
        <div className="bg-gray-50 rounded-lg px-3 py-2">
          <span className="text-gray-400 block mb-0.5">To</span>
          <span className="text-gray-700 font-medium">{formatDate(item.onDutyTo)}</span>
        </div>
      </div>

      {/* Reason */}
      {item.reason && (
        <div className="text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-2.5 border border-gray-100">
          <span className="text-gray-400 font-medium">Reason: </span>
          {item.reason}
        </div>
      )}

      {/* Documents */}
      {(item.odForm || item.geoTagImages) && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Documents
          </p>

          <div className="flex flex-wrap gap-2">
            {item.odForm && (
              <button
                type="button"
                 disabled={!!downloadingFile}
                onClick={() =>onDownload(item.odForm, "OD_Form.xlsx", `excel-${id}`)}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium
                  bg-green-50 text-green-700 border border-green-200
                  hover:bg-green-600 hover:text-white hover:border-green-600 transition-colors"
              >
  {downloadingFile === `excel-${id}` ? (
    <Loader2 size={15} className="animate-spin" />
  ) : (
    <FileSpreadsheet size={15} />
  )}
  {downloadingFile === "excel" ? "Downloading..." : "Download Excel"}
              </button>
            )}

            {item.geoTagImages && (
              <button
                type="button"
                disabled={!!downloadingFile}
                onClick={() => {
  const extension = item.geoTagImages.split(".").pop()?.toLowerCase() || "jpg";
   onDownload(
    item.geoTagImages,
    `OD_GeoTag_Image.${extension}`,
    `image-${id}`
  );
}}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium
                  bg-blue-50 text-blue-700 border border-blue-200
                  hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors"
              >
                {downloadingFile === `image-${id}` ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <ImageIcon size={15} />
                )}
                {downloadingFile === "image" ? "Downloading..." : "Download Image"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2 pt-2 border-t border-gray-100">
        <button
          onClick={() => onAction(item, "OD", "Approved", id)}
          disabled={loading}
          className="flex-1 text-xs font-medium py-2 rounded-lg bg-green-600 text-white 
            hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? "..." : "✓ Approve"}
        </button>
        <button
          onClick={() => onAction(item, "OD", "Rejected", id)}
          disabled={loading}
          className="flex-1 text-xs font-medium py-2 rounded-lg border border-red-200 text-red-600 
            hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? "..." : "✕ Reject"}
        </button>
      </div>
    </div>
  );
};

/* ════════════════════════════════════════
   Comp Off CARD
════════════════════════════════════════ */
const CompOffCard = ({ item, onAction, actionLoadingId }) => {
  const id = `co-${item.empId}-${item.workedDate}`;
  const loc = getLocation(item.empId);
  const loading = actionLoadingId === id;

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 hover:border-indigo-200 transition-colors">

      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">

            <span className="text-sm font-medium text-gray-800">
              {item.empName || item.empId}
            </span>

            <Badge
              label={loc}
              style={LOC_STYLE[loc]}
            />

            <Badge
              label="CO"
              style={TYPE_STYLE.CO}
            />

          </div>

          <div className="text-xs text-gray-400 mt-0.5">
            {item.empId}
          </div>
        </div>

        <Badge
          label={resolveStatus(item.status)}
          style={
            STATUS_STYLE[item.status] ||
            "bg-gray-100 text-gray-500"
          }
        />
      </div>


      {/* Dates */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-500">

        <div>
          <span className="text-gray-400">
            Worked Date:
          </span>{" "}
          {formatDate(item.workedDate)}
        </div>

        <div>
          <span className="text-gray-400">
            Availed Date:
          </span>{" "}
          {formatDate(item.availedDate)}
        </div>

      </div>


      {/* Reason */}
      {item.workedReason && (
        <div className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
          <span className="text-gray-400">
            Reason:
          </span>{" "}
          {item.workedReason}
        </div>
      )}


      {/* Action */}
      <div className="flex gap-2 pt-1 border-t border-gray-100">

        <button
          onClick={() =>
            onAction(item, "CO", "Approved", id)
          }
          disabled={loading}
          className="flex-1 text-xs font-medium py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          {loading ? "..." : "✓ Approve"}
        </button>

        <button
          onClick={() =>
            onAction(item, "CO", "Rejected", id)
          }
          disabled={loading}
          className="flex-1 text-xs font-medium py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
        >
          {loading ? "..." : "✕ Reject"}
        </button>

      </div>

    </div>
  );
};

/* ════════════════════════════════════════
   ALL REQUESTS — Table row
════════════════════════════════════════ */
const AllRequestRow = ({ item, type, onRevokeClick, onApproveClick }) => {
  const empId = item.employeeId || item.empId || "—";
  const loc   = getLocation(empId);
  const statusLabel = resolveStatus(item.status);
  const adminid = item.adminEmpId || "—";
  let fromDate = "—", toDate = null, detail = null;

  if (type === "Leave") {
    fromDate = formatDate(item.leaveFrom);
    toDate   = formatDate(item.leaveTo);
    detail   = item.typeOfLeave || item.reasonForLeave;
  } else if (type === "Permission") {
    fromDate = formatDate(item.Date);
    detail   = item.permissionType || item.reasonForPermission;
  } else if (type === "OD") {
    fromDate = formatDate(item.onDutyFrom);
    toDate   = formatDate(item.onDutyTo);
    detail   = item.reason;
  } else if (type === "CO") {
    fromDate = formatDate(item.workedDate);
    toDate   = formatDate(item.availedDate);
    detail   = item.workedReason;
  }

 
  return (
    <tr className="border-t border-gray-100 hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3">
        <div className="text-sm font-medium text-gray-800">{item.empName || empId}</div>
        <div className="text-xs text-gray-400">{empId}</div>
      </td>
      <td className="px-4 py-3 text-sm font-medium text-gray-800">{adminid}</td>
      <td className="px-4 py-3"><Badge label={loc} style={LOC_STYLE[loc]} /></td>
      <td className="px-4 py-3"><Badge label={type} style={TYPE_STYLE[type]} /></td>
      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
        {fromDate}{toDate && toDate !== "—" ? ` → ${toDate}` : ""}
      </td>
      <td className="px-4 py-3"><Badge label={format(detail) || "—"} style={DETAILS_STYLE[format(detail) || "—"]} /></td>
      <td className="px-4 py-3">
  {item.noOfDays ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-100">
      {item.noOfDays}
      <span className="font-medium">
        {Number(item.noOfDays) === 1 ? "Day" : "Days"}
      </span>
    </span>
  ) : (
    <span className="text-gray-400 text-xs">—</span>
  )}
</td>
      <td className="px-2 py-3">
   {resolveStatus(item.status) === "Pending" && (
  <button
    onClick={() => onApproveClick(item, type)}
    className="
      group relative inline-flex items-center gap-1.5
      px-3.5 py-1.5
      rounded-md
      bg-gradient-to-r from-emerald-500 to-green-500
      text-xs font-semibold text-white
      shadow-sm shadow-green-200
      transition-all duration-200 ease-out
      hover:-translate-y-0.5
      hover:shadow-md hover:shadow-green-300
      active:translate-y-0
      active:scale-95
      overflow-hidden
    "
  >
    {/* Shine animation */}
    <span
      className="
        absolute inset-0
        -translate-x-full
        bg-gradient-to-r
        from-transparent via-white/30 to-transparent
        group-hover:translate-x-full
        transition-transform duration-700
      "
    />

    
    <span className="relative">
      Approve
    </span>
  </button>
)}    
 {resolveStatus(item.status) === "Approved" && (
  <button
    onClick={() => onRevokeClick(item, type)}
    className="
      group relative inline-flex items-center gap-1.5
      px-3.5 py-1.5
      rounded-md
      bg-gradient-to-r from-red-500 to-rose-500
      text-xs font-semibold text-white
      shadow-sm shadow-red-200
      transition-all duration-200 ease-out
      hover:-translate-y-0.5
      hover:shadow-md hover:shadow-red-300
      active:translate-y-0
      active:scale-95
      overflow-hidden
    "
  >
    {/* Shine animation */}
    <span
      className="
        absolute inset-0
        -translate-x-full
        bg-gradient-to-r
        from-transparent via-white/30 to-transparent
        group-hover:translate-x-full
        transition-transform duration-700
      "
    />

    {/* Revoke icon */}
   

    <span className="relative">
      Revoke
    </span>
  </button>
)}
</td>
      <td className="px-4 py-3">
        <Badge label={statusLabel} style={STATUS_STYLE[item.status] || "bg-gray-100 text-gray-500"} />
      </td>
    </tr>
  );
};

/* ════════════════════════════════════════
   REVOKE REASON MODAL
════════════════════════════════════════ */
const RevokeModal = ({ target, onClose, onConfirm, submitting }) => {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);

  if (!target) return null;

  const { item, type } = target;
  const empId = item.employeeId || item.empId || "—";
  const empName = item.empName || empId;

  const trimmed = reason.trim();
  const error =
    trimmed.length === 0
      ? "Reason is required"
      : trimmed.length > 300
      ? "Reason must be 300 characters or fewer"
      : null;

  const handleConfirm = () => {
    setTouched(true);
    if (error) return;
    onConfirm(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">Revoke {type} request</h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {empName} <span className="text-gray-400">({empId})</span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">
            Reason for revoking <span className="text-red-500">*</span>
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            rows={3}
            maxLength={300}
            placeholder="Enter reason for revoking this request..."
            className={`w-full border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 ${
              touched && error
                ? "border-red-300 focus:ring-red-300"
                : "border-gray-200 focus:ring-indigo-400"
            }`}
          />
          <div className="flex items-center justify-between mt-1">
            <span className={`text-xs ${touched && error ? "text-red-500" : "text-gray-400"}`}>
              {touched && error ? error : `${trimmed.length}/300`}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {submitting && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            {submitting ? "Revoking..." : "Confirm Revoke"}
          </button>
        </div>
      </div>
    </div>
  );
};


/* ════════════════════════════════════════
   APPROVE REASON MODAL
════════════════════════════════════════ */
const ApproveModal = ({ target, onClose, onConfirm, submitting }) => {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);

  if (!target) return null;

  const { item, type } = target;
  const empId = item.employeeId || item.empId || "—";
  const empName = item.empName || empId;

  const trimmed = reason.trim();
  const error =
    trimmed.length === 0
      ? "Reason is required"
      : trimmed.length > 300
      ? "Reason must be 300 characters or fewer"
      : null;

  const handleConfirm = () => {
    setTouched(true);
    if (error) return;
    onConfirm(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">Approve {type} request</h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {empName} <span className="text-gray-400">({empId})</span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">
            Reason for approving <span className="text-red-500">*</span>
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            rows={3}
            maxLength={300}
            placeholder="Enter reason for approving this request..."
            className={`w-full border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 ${
              touched && error
                ? "border-red-300 focus:ring-red-300"
                : "border-gray-200 focus:ring-indigo-400"
            }`}
          />
          <div className="flex items-center justify-between mt-1">
            <span className={`text-xs ${touched && error ? "text-red-500" : "text-gray-400"}`}>
              {touched && error ? error : `${trimmed.length}/300`}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {submitting && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            {submitting ? "Approving..." : "Confirm Approve"}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ════════════════════════════════════════
   MAIN COMPONENT
════════════════════════════════════════ */
const PendingRequests = () => {
  const [tab, setTab] = useState("my");

  /* My Requests */
  const [pendingLeaves,      setPendingLeaves]      = useState([]);
  const [pendingPermissions, setPendingPermissions] = useState([]);
  const [pendingOds,         setPendingOds]         = useState([]);
  const [pendingCompOffs, setPendingCompOffs]       = useState([]);
  const [loadingMy,          setLoadingMy]          = useState(false);
  const [errorMy,            setErrorMy]            = useState(null);

  /* All Requests */
  const [allData,    setAllData]    = useState({});
  const [loadingAll, setLoadingAll] = useState(false);
  const [errorAll,   setErrorAll]   = useState(null);

  /* Per-card action loading */
  const [actionLoadingId, setActionLoadingId] = useState(null);

  /* Revoke modal */
  const [revokeTarget, setRevokeTarget] = useState(null); // { item, type }
  const [revokeSubmitting, setRevokeSubmitting] = useState(false);

    /* Revoke modal */
  const [approveTarget, setApproveTarget] = useState(null); // { item, type }
  const [approveSubmitting, setApproveSubmitting] = useState(false);

  /* All tab filters */
  const [filterType,   setFilterType]   = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterMonthYear, setFilterMonthYear] = useState("All"); // NEW
  const [filterLoc,    setFilterLoc]    = useState("All");
  const [search,       setSearch]       = useState("");

  const token = sessionStorage.getItem("authToken");
  const user  = JSON.parse(sessionStorage.getItem("authUser") || "{}");


  const [downloadingFile, setDownloadingFile] = useState(null);


  // Download receipt by path
const downloadReceiptByPath = async (filePath, fileName,fileId) => {
  try {
    if (!filePath) {
      toast.error("File not available");
      return;
    }
   setDownloadingFile(fileId);
    const response = await fetch(
      `${API_BASE_URL}/api/fee-reciepts/file?path=${encodeURIComponent(filePath)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error("Failed to download file");
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => window.URL.revokeObjectURL(url), 1000);

    toast.success("File downloaded successfully");
  } catch (error) {
    console.error(error);
    toast.error("Failed to download file");
  } finally {
    setDownloadingFile(null);
  }
};



  /* ─── Fetch My Requests ─── */
  const fetchMyRequests = useCallback(async () => {
    try {
      setLoadingMy(true);
      setErrorMy(null);
      const res = await fetch(
        `${API_BASE_URL}/admin/adminDashBoardDetails?rmEmpId=${user?.employeeId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const json = await res.json();
      setPendingLeaves(json.pendingLeaves           || []);
      setPendingPermissions(json.pendingPermissions || []);
      setPendingOds(json.pendingOds                 || []);
      setPendingCompOffs(json.pendingCompOffs || []);
    } catch (e) {
      setErrorMy(e.message || "Failed to load requests");
    } finally {
      setLoadingMy(false);
    }
  }, [token, user?.employeeId]);

  /* ─── Fetch All Requests ─── */
  const fetchAllRequests = useCallback(async () => {
    try {
      setLoadingAll(true);
      setErrorAll(null);
      const res = await fetch(`${API_BASE_URL}/getAllRequest`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const json = await res.json();
      setAllData(json || {});
    } catch (e) {
      setErrorAll(e.message || "Failed to load all requests");
    } finally {
      setLoadingAll(false);
    }
  }, [token]);

  useEffect(() => {
    fetchMyRequests();
    fetchAllRequests();
  }, [fetchMyRequests, fetchAllRequests]);

  /* ─── Approve / Reject ─── */
  const handleAction = useCallback(async (item, type, status, uniqueId) => {
    try {
      setActionLoadingId(uniqueId);
      const endpoint = `${API_BASE_URL}${APPROVE_API[type]}`;

      // ❗ Send FULL object + updated status
      let body = {};

    // ✅ COMMON FIELD
    const empId = item.empId || item.employeeId;

    // ===========================
    // ✅ LEAVE PAYLOAD
    // ===========================
    if (type === "Leave") {
      body = {
        adminEmpId: user?.employeeId, // ✅ logged-in admin
        empId: empId,
        leaveFrom: item.leaveFrom,
        leaveTo: item.leaveTo,
        sessionFrom: item.sessionFrom,
        sessionTo: item.sessionTo,
        noOfLeaves: item.noOfLeaves || item.noOfDays,
        typeOfLeave: item.typeOfLeave,
        reasonForLeave: item.reasonForLeave,
        leaveStatus: status,
      };
    }

    // ===========================
    // ✅ PERMISSION PAYLOAD
    // ===========================
    else if (type === "Permission") {
      body = {
        empId: empId,
        permissionDate: item.permissionDate || item.Date, // ⚠️ API mismatch fix
        permissionType: item.permissionType,
        reasonForPermission: item.reasonForPermission,
        permissionStatus: status,
      };
    }

    // ===========================
    // ✅ OD PAYLOAD
    // ===========================
    else if (type === "OD") {
      body = {
        adminEmpId: item.adminEmpId,
        empId: empId,
        onDutyFrom: item.onDutyFrom,
        onDutyTo: item.onDutyTo,
        sessionFrom: item.sessionFrom,
        sessionTo: item.sessionTo,
        noOfDays: item.noOfDays,
        reason: item.reason,
        appliedOn: item.appliedOn,
        status: status,
      };
    }
      else if (type === "CO") {
        body = {
          empId: empId,
          collegeLocation: item.collegeLocation,
          appliedOn: item.appliedOn,
          adminEmpId: item.adminEmpId,
          workedDate: item.workedDate,
          empName: item.empName,
          workedReason: item.workedReason,
          availedDate: item.availedDate,
          status: status,
        };
      }
    

      // ❗ Trim location if present
      if (body.location) body.location = body.location.trim();

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error(`Failed to ${status.toLowerCase()} request`);

      toast.success(`${type} ${status.toLowerCase()} successfully`);

      await fetchMyRequests();
    } catch (e) {
      toast.error(e.message || "Action failed");
    } finally {
      setActionLoadingId(null);
    }
  }, [token, fetchMyRequests,user]);

  /* ─── Revoke: open modal ─── */
  const openRevokeModal = useCallback((item, type) => {
    setRevokeTarget({ item, type });
  }, []);

  const closeRevokeModal = useCallback(() => {
    if (revokeSubmitting) return;
    setRevokeTarget(null);
  }, [revokeSubmitting]);

   // ===========================
    // ✅ Refresh both my requests and all requests after action
    // ===========================
  const handleRevoke = async (revokeReason) => {
  if (!revokeTarget) return;
  const { item, type } = revokeTarget;

  try {
    setRevokeSubmitting(true);

    let body = {};
    const empId = item.empId || item.employeeId;

    if (type === "Leave") {
      body = {
        adminEmpId: user.employeeId,
        empId,
        leaveFrom: item.leaveFrom,
        leaveTo: item.leaveTo,
        sessionFrom: item.sessionFrom,
        sessionTo: item.sessionTo,
        noOfLeaves: item.noOfDays,
        typeOfLeave: item.typeOfLeave,
        reasonForLeave: item.reasonForLeave,
        leaveStatus: "Revoked",
        revokeReason,
      };
    } else if (type === "Permission") {
      body = {
        empId,
        permissionDate: item.permissionDate || item.Date,
        permissionType: item.permissionType,
        reasonForPermission: item.reasonForPermission,
        permissionStatus: "Revoked",
        revokeReason,
      };
    } else {
      body = {
        adminEmpId: item.adminEmpId,
        empId,
        onDutyFrom: item.onDutyFrom,
        onDutyTo: item.onDutyTo,
        sessionFrom: item.sessionFrom,
        sessionTo: item.sessionTo,
        noOfDays: item.noOfDays,
        reason: item.reason,
        appliedOn: item.appliedOn,
        status: "Revoked",
        revokeReason,
      };
    }

    const endpoint = `${API_BASE_URL}${APPROVE_API[type]}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error("Failed to revoke");

    toast.success("Request revoked successfully");

    setRevokeTarget(null);
    fetchAllRequests();
    fetchMyRequests();
  } catch (err) {
    toast.error(err.message);
  } finally {
    setRevokeSubmitting(false);
  }
};


 const openApproveModal = useCallback((item, type) => {
    setApproveTarget({ item, type });
  }, []);

  const closeApproveModal = useCallback(() => {
    if (approveSubmitting) return;
    setApproveTarget(null);
  }, [approveSubmitting]);



   // ===========================
    // ✅ Refresh both my requests and all requests after action
    // ===========================
  const handleApprove = async (approveReason) => {
  if (!approveTarget) return;
  const { item, type } = approveTarget;

  try {
    setApproveSubmitting(true);

    let body = {};
    const empId = item.empId || item.employeeId;

    if (type === "Leave") {
      body = {
        adminEmpId: user.employeeId,
        empId,
        leaveFrom: item.leaveFrom,
        leaveTo: item.leaveTo,
        sessionFrom: item.sessionFrom,
        sessionTo: item.sessionTo,
        noOfLeaves: item.noOfDays,
        typeOfLeave: item.typeOfLeave,
        reasonForLeave: item.reasonForLeave,
        leaveStatus: "Approved",
        approveReason,
      };
    } else if (type === "Permission") {
      body = {
        empId,
        permissionDate: item.permissionDate || item.Date,
        permissionType: item.permissionType,
        reasonForPermission: item.reasonForPermission,
        permissionStatus: "Approved",
        approveReason,
      };
    } else {
      body = {
        adminEmpId: item.adminEmpId,
        empId,
        collegeLocation: item.collegeLocation,
        empName: item.empName,
        workedReason: item.workedReason,
        availedDate: item.availedDate,
        appliedOn: item.appliedOn,
        workedDate: item.workedDate,
        onDutyFrom: item.onDutyFrom,
        availedReason: item.availedReason,
        onDutyTo: item.onDutyTo,
        sessionFrom: item.sessionFrom,
        sessionTo: item.sessionTo,
        noOfDays: item.noOfDays,
        reason: item.reason,
        status: "Approved",
        approveReason,
      };
    }

    const endpoint = `${API_BASE_URL}${APPROVE_API[type]}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
     const text = await res.text();
    if (!res.ok) throw new Error(text||"Failed too approve");

    

    toast.success("Request approved successfully");

    setApproveTarget(null);
    fetchAllRequests();
    fetchMyRequests();
  } catch (err) {
    toast.error(err.message);
  } finally {
    setApproveSubmitting(false);
  }
};

  /* ─── Flatten All Requests ─── */
  const flatAll = useMemo(() => {
    const rows = [];
    const leaves = [
  ...(allData.pendingLeaves || []),
  ...(allData.approvedLeaves || []),
  ...(allData.rejectedLeaves || []),
  ...(allData.withdrawnLeaves || []),
];

const permissions = [
  ...(allData.pendingPermissions || []),
  ...(allData.approvedPermissions || []),
  ...(allData.rejectedPermissions || []),
  ...(allData.withdrawnPermissions || []),
];

const ods = [
  ...(allData.pendingOds || []),
  ...(allData.approvedOds || []),
  ...(allData.rejectedOds || []),
  ...(allData.withdrawnOds || []),
];

const co=[
  ...(allData.pendingCompOffs || []),
  ...(allData.approvedCompOffs || []),
  ...(allData.rejectedCompOffs || []),
  ...(allData.withdrawnCompOffs || []),
]
    leaves.forEach((i)      => rows.push({ ...i, _type: "Leave"      }));
    permissions.forEach((i) => rows.push({ ...i, _type: "Permission" }));
    ods.forEach((i)         => rows.push({ ...i, _type: "OD"         }));
    co.forEach((i)           => rows.push({ ...i, _type: "CO"           }));
    return rows;
  }, [allData]);

  const filteredAll = useMemo(() => {
    return flatAll.filter((r) => {
      const empId = (r.employeeId || r.empId || "").toLowerCase();
      const name  = (r.empName || "").toLowerCase();
      const s     = search.toLowerCase();
      const matchSearch = !search || name.includes(s) || empId.includes(s);
      const matchType   = filterType   === "All" || r._type === filterType;
      const matchLoc    = filterLoc    === "All" || getLocation(r.employeeId || r.empId) === filterLoc;
      const matchStatus = filterStatus === "All" || resolveStatus(r.status) === filterStatus;


      let date = "";

if (r._type === "Leave") {
  date = r.leaveFrom;
} else if (r._type === "Permission") {
  date = r.Date;
} else {
  date = r.onDutyFrom;
}

let matchMonthYear = true;

if (filterMonthYear !== "All") {
  const d = parseDate(date);

  if (d instanceof Date && !isNaN(d.getTime())) {
    const value = `${d.getFullYear()}-${String(
      d.getMonth() + 1
    ).padStart(2, "0")}`;

    matchMonthYear = value === filterMonthYear;
  } else {
    matchMonthYear = false;
  }
}
      return matchSearch && matchType && matchLoc && matchStatus && matchMonthYear;
    });
}, [
  flatAll,
  search,
  filterType,
  filterLoc,
  filterStatus,
  filterMonthYear,
]);


  // for month-year filter dropdown
  const monthYearOptions = useMemo(() => {
  const months = new Set();

  flatAll.forEach((r) => {
    let date = "";

if (r._type === "Leave") {
  date = r.leaveFrom;
} else if (r._type === "Permission") {
  date = r.Date;
} else if (r._type === "OD") {
  date = r.onDutyFrom;
} else if (r._type === "CO") {
  date = r.workedDate;
}

    if (date) {
      const d = parseDate(date);

      if (!isNaN(d)) {
        months.add(
          `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        );
      }
    }
  });

  return [...months].sort().reverse();
}, [flatAll]);

  const totalPending = pendingLeaves.length + pendingPermissions.length + pendingOds.length + pendingCompOffs.length;

  return (
    <div className="space-y-5">

      {/* ─── Main Tabs ─── */}
      <div className="flex gap-1 border-b border-gray-200">
        <button
          onClick={() => setTab("my")}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
            tab === "my"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          My requests
          {totalPending > 0 && (
            <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">
              {totalPending}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab("all")}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            tab === "all"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          All requests
        </button>
      </div>

      {/* ════════ MY REQUESTS TAB ════════ */}
      {tab === "my" && (
        <div className="space-y-8">

          {errorMy && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
              <span>⚠</span> {errorMy}
              <button onClick={fetchMyRequests} className="ml-auto underline text-xs">Retry</button>
            </div>
          )}

          {loadingMy && <Skeleton count={6} />}

          {!loadingMy && !errorMy && totalPending === 0 && (
            <div className="text-center py-20 text-gray-400">
              <div className="text-4xl mb-3">✅</div>
              <div className="text-sm">No pending requests assigned to you</div>
            </div>
          )}

          {/* Pending Leaves */}
          {!loadingMy && pendingLeaves.length > 0 && (
            <div>
              <SectionHeader label="Leave requests" count={pendingLeaves.length} />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingLeaves.map((item, i) => (
                  <LeaveCard
                    key={`leave-${i}`}
                    item={item}
                    onAction={handleAction}
                    actionLoadingId={actionLoadingId}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Pending Permissions */}
          {!loadingMy && pendingPermissions.length > 0 && (
            <div>
              <SectionHeader label="Permission requests" count={pendingPermissions.length} />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingPermissions.map((item, i) => (
                  <PermissionCard
                    key={`perm-${i}`}
                    item={item}
                    onAction={handleAction}
                    actionLoadingId={actionLoadingId}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Pending ODs */}
          {!loadingMy && pendingOds.length > 0 && (
            <div>
              <SectionHeader label="On duty requests" count={pendingOds.length} />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingOds.map((item, i) => (
                  <ODCard
                    key={`od-${i}`}
                    item={item}
                    onAction={handleAction}
                    actionLoadingId={actionLoadingId}
                    onDownload={downloadReceiptByPath}
                     downloadingFile={downloadingFile}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Pending Comp-Offs */}
         {!loadingMy && pendingCompOffs.length > 0 && (
           <div>
             <SectionHeader
               label="Comp-Off requests"
               count={pendingCompOffs.length}
             />
         
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
         
               {pendingCompOffs.map((item, i) => (
                 <CompOffCard
                   key={`co-${i}`}
                   item={item}
                   onAction={handleAction}
                   actionLoadingId={actionLoadingId}
                 />
               ))}
         
             </div>
           </div>
         )}
        </div>

        
      )}

      {/* ════════ ALL REQUESTS TAB ════════ */}
      {tab === "all" && (
        <div className="space-y-4">

          {/* Filters */}
        <div className="bg-white shadow-md rounded-xl border border-gray-100 p-4 mb-4">
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">

    {/* Search */}
    <div>
      <label className="block text-xs font-semibold text-gray-500 mb-1">
        Search
      </label>
      <input
        type="text"
        placeholder="Employee Name / ID"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full border border-gray-200 shadow-sm px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
      />
    </div>

    {/* Type */}
    <div>
      <label className="block text-xs font-semibold text-gray-500 mb-1">
        Type
      </label>
      <select
        value={filterType}
        onChange={(e) => setFilterType(e.target.value)}
        className="w-full border border-gray-200 shadow-sm px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
      >
        {["All", "Leave", "Permission", "OD", "CO"].map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </div>

    {/* Status */}
    <div>
      <label className="block text-xs font-semibold text-gray-500 mb-1">
        Status
      </label>
      <select
        value={filterStatus}
        onChange={(e) => setFilterStatus(e.target.value)}
        className="w-full border border-gray-200 shadow-sm px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
      >
        {["All", "Pending", "Approved", "Rejected", "Withdrawn"].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </div>

    {/* Location */}
    <div>
      <label className="block text-xs font-semibold text-gray-500 mb-1">
        Location
      </label>
      <select
        value={filterLoc}
        onChange={(e) => setFilterLoc(e.target.value)}
        className="w-full border border-gray-200 shadow-sm px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
      >
        {["All", "Palakkad", "Chittoor"].map((l) => (
          <option key={l}>{l}</option>
        ))}
      </select>
    </div>

  {/* Month-Year */}
  <div>
  <label className="block text-xs font-semibold text-gray-500 mb-1">
    Month & Year
  </label>

  <select
    value={filterMonthYear}
    onChange={(e) => setFilterMonthYear(e.target.value)}
    className="w-full border border-gray-200 shadow-sm px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
  >
    <option value="All">All</option>

    {monthYearOptions.map((m) => (
      <option key={m} value={m}>
        {new Date(`${m}-01`).toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
        })}
      </option>
    ))}
  </select>
</div>

  </div>

  {(search || filterType !== "All" || filterStatus !== "All" || filterLoc !== "All") && (
    <div className="mt-3 text-xs text-gray-500 text-right">
      Showing <span className="font-semibold">{filteredAll.length}</span> of{" "}
      <span className="font-semibold">{flatAll.length}</span> requests
    </div>
  )}
</div>
          {errorAll && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
              <span>⚠</span> {errorAll}
              <button onClick={fetchAllRequests} className="ml-auto underline text-xs">Retry</button>
            </div>
          )}

          {loadingAll && (
            <div className="space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />
              ))}
            </div>
          )}

          {!loadingAll && !errorAll && filteredAll.length === 0 && (
            <div className="text-center py-20 text-gray-400">
              <div className="text-4xl mb-3">📋</div>
              <div className="text-sm">
                {search || filterType !== "All" || filterStatus !== "All" || filterLoc !== "All"
                  ? "No requests match your filters"
                  : "No requests found"}
              </div>
            </div>
          )}

          {!loadingAll && filteredAll.length > 0 && (
            <div className="bg-white overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Employee</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Admin</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Location</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Type</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 whitespace-nowrap">Date / Period</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Details</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">No. of Days</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Action</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAll.map((item, i) => (
                    <AllRequestRow key={i} item={item} type={item._type} onRevokeClick={openRevokeModal} onApproveClick={openApproveModal} />
                  ))}
                
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── Revoke Reason Modal ─── */}
      <RevokeModal
        target={revokeTarget}
        onClose={closeRevokeModal}
        onConfirm={handleRevoke}
        submitting={revokeSubmitting}
      />


      {/* ─── Approve Reason Modal ─── */}
      <ApproveModal
        target={approveTarget}
        onClose={closeApproveModal}
        onConfirm={handleApprove}
        submitting={approveSubmitting}
      />
    </div>
  );
};

export default PendingRequests;
