import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { API_BASE_URL } from "../../config/api";
import DatePicker from "react-datepicker";
import { format, eachDayOfInterval, isSunday } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";
import {
  CalendarDays,
  FileText,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
} from "lucide-react";
import toast from "react-hot-toast";

/* ================= FILE RULES ================= */
const EXCEL_EXTENSIONS = ["xlsx", "xls"];
const EXCEL_MAX_MB = 5;

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];
const IMAGE_MAX_MB = 5; // final size that is uploaded
const IMAGE_PICK_MAX_MB = 15; // CHANGED: biggest photo we accept before compressing
const IMAGE_COMPRESS_ABOVE_MB = 1; // CHANGED: compress images bigger than this
const IMAGE_MAX_DIMENSION = 1600; // CHANGED: resize longest side to this (px)
const IMAGE_QUALITY = 0.8; // CHANGED: JPEG quality

const TOTAL_MAX_MB = 8; // CHANGED: Excel + image together. Keep below the backend request limit

const REASON_MAX = 100;

const getExt = (name = "") => name.split(".").pop().toLowerCase();

// CHANGED: shows sizes like "2.3 MB"
const formatSize = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const validateExcel = (file) => {
  if (!file) return "Excel file is required";
  if (!EXCEL_EXTENSIONS.includes(getExt(file.name)))
    return "Only .xlsx or .xls files are allowed";
  if (file.size === 0) return "Excel file is empty";
  if (file.size > EXCEL_MAX_MB * 1024 * 1024)
    return `Excel file must be under ${EXCEL_MAX_MB} MB`;
  return null;
};

// CHANGED: no longer checks file.type (it is empty on some phones/browsers).
// Checks extension only, and takes a max size so we can validate before and after compression.
const validateImage = (file, maxMb = IMAGE_MAX_MB) => {
  if (!file) return "Image is required";
  if (!IMAGE_EXTENSIONS.includes(getExt(file.name)))
    return "Only JPG, PNG or WEBP images are allowed";
  if (file.size === 0) return "Image is empty";
  if (file.size > maxMb * 1024 * 1024)
    return `Image must be under ${maxMb} MB`;
  return null;
};

// CHANGED: NEW - shrinks big photos in the browser before upload
// If anything fails, the original file is returned (so nothing breaks).
const compressImage = (file) =>
  new Promise((resolve) => {
    if (file.size <= IMAGE_COMPRESS_ABOVE_MB * 1024 * 1024) {
      resolve(file);
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);

      const scale = Math.min(
        1,
        IMAGE_MAX_DIMENSION / Math.max(img.width, img.height)
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff"; // white background for transparent PNGs
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file); // compression did not help
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, "");
          resolve(
            new File([blob], `${baseName}.jpg`, {
              type: "image/jpeg",
              lastModified: Date.now(),
            })
          );
        },
        "image/jpeg",
        IMAGE_QUALITY
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });

/* ================= API HELPERS ================= */
// Reads the body once and safely tries to parse JSON
const readResponse = async (response) => {
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* body is not JSON */
  }
  return { data, text };
};

// CHANGED: handles 401 / 403 / 413 with clear messages.
// `isUpload` = true only for the odApply request (a 403 there is usually a size problem).
// Never shows raw HTML or stack traces to the user.
const getApiMessage = (response, { data, text }, fallback, isUpload = false) => {
  if (response.status === 413)
    return "Files are too large for the server. Use smaller files and try again";
  if (response.status === 401)
    return "Session expired. Please log in again";
  if (response.status === 403)
    return isUpload
      ? "Upload was blocked by the server (403). Your files may be too large. Try smaller files, or contact admin if it continues"
      : "You do not have permission for this action (403)";
  if (response.status >= 500) return "Server error. Please try again later";
  if (data?.message) return data.message;
  if (text && text.length < 200 && !text.trim().startsWith("<")) return text;
  return fallback;
};

// fetch() throws TypeError when the request never reached the server
// (offline, CORS, blocked, request too large for proxy, etc.)
const getNetworkMessage = (err) =>
  err instanceof TypeError
    ? "Network error. Check your connection, or the files may be too large"
    : "Something went wrong. Please try again";

const EMPTY_STATUS = { type: "", text: "" };

const ApplyOd = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const campus = user?.employeeId?.startsWith("AREP") ? "Palakkad" : "Chittoor";

  /* ================= STATE ================= */
  const [fromDate, setFromDate] = useState(null);
  const [toDate, setToDate] = useState(null);

  const [sessionFrom, setSessionFrom] = useState("1");
  const [sessionTo, setSessionTo] = useState("2");

  const [reason, setReason] = useState("");

  const [excelFile, setExcelFile] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [excelError, setExcelError] = useState("");
  const [imageError, setImageError] = useState("");
  const [imageInfo, setImageInfo] = useState(""); // CHANGED: NEW - "Compressed 6.2 MB -> 0.8 MB"

  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [compressing, setCompressing] = useState(false); // CHANGED: NEW

  // eligible = "server said these dates are OK" (controls the submit button only)
  const [eligible, setEligible] = useState(false);
  // status = what the banner shows; its type controls the color
  const [status, setStatus] = useState(EMPTY_STATUS);

  const showError = (text) => setStatus({ type: "error", text });
  const showSuccess = (text) => setStatus({ type: "success", text });
  const clearStatus = () => setStatus(EMPTY_STATUS);

  /* ================= CALCULATE DAYS ================= */
  const totalDays = useMemo(() => {
    if (!fromDate || !toDate) return 0;

    const days = eachDayOfInterval({ start: fromDate, end: toDate }).filter(
      (d) => !isSunday(d)
    );

    if (days.length === 0) return 0;

    const isSame =
      format(fromDate, "yyyy-MM-dd") === format(toDate, "yyyy-MM-dd");

    if (isSame) {
      if (sessionFrom === "1" && sessionTo === "1") return 0.5;
      if (sessionFrom === "2" && sessionTo === "2") return 0.5;
      if (sessionFrom === "2" && sessionTo === "1") return 0;
      return 1;
    }

    let total = days.length;

    if (sessionFrom === "2") total -= 0.5;
    if (sessionTo === "1") total -= 0.5;

    return total;
  }, [fromDate, toDate, sessionFrom, sessionTo]);

  /* ================= VALIDATION ================= */
  // Date / session validation (drives the eligibility check)
  const validateDates = () => {
    if (!fromDate || !toDate) return "Select dates";
    if (toDate < fromDate) return "Invalid date range";

    const same =
      format(fromDate, "yyyy-MM-dd") === format(toDate, "yyyy-MM-dd");

    if (same && sessionFrom === "2" && sessionTo === "1") {
      return "Invalid session selection";
    }

    if (totalDays <= 0) return "Selected period has no working days";

    return null;
  };

  // Full-form validation (runs on submit)
  const validateAll = () => {
    if (!user?.employeeId || !user?.adminId)
      return "User details missing. Please log in again";

    const dateError = validateDates();
    if (dateError) return dateError;

    if (reason.length > REASON_MAX)
      return `Reason must be ${REASON_MAX} characters or less`;

    const exErr = validateExcel(excelFile);
    const imgErr = validateImage(imageFile);
    setExcelError(exErr || "");
    setImageError(imgErr || "");
    if (exErr || imgErr) return "Fix the file errors before submitting";

    // CHANGED: NEW - total size of both files together
    const totalBytes = excelFile.size + imageFile.size;
    if (totalBytes > TOTAL_MAX_MB * 1024 * 1024)
      return `Excel + image together must be under ${TOTAL_MAX_MB} MB (now ${formatSize(
        totalBytes
      )})`;

    return null;
  };

  /* ================= FILE HANDLERS ================= */
  const handleExcelChange = (e) => {
    const f = e.target.files?.[0] || null;
    const err = f ? validateExcel(f) : "";
    setExcelError(err || "");
    if (err) {
      e.target.value = ""; // clear invalid selection
      setExcelFile(null);
      return;
    }
    setExcelFile(f);
  };

  // CHANGED: now async - validates, compresses big photos, then validates the final file
  const handleImageChange = async (e) => {
    const input = e.target;
    const f = input.files?.[0] || null;

    setImageInfo("");
    setImageError("");

    if (!f) {
      setImageFile(null);
      return;
    }

    // check extension + raw size (up to IMAGE_PICK_MAX_MB)
    const pickErr = validateImage(f, IMAGE_PICK_MAX_MB);
    if (pickErr) {
      setImageError(pickErr);
      input.value = "";
      setImageFile(null);
      return;
    }

    setCompressing(true);
    try {
      const finalFile = await compressImage(f);

      // check the final size (must be under IMAGE_MAX_MB)
      const finalErr = validateImage(finalFile);
      if (finalErr) {
        setImageError(finalErr);
        input.value = "";
        setImageFile(null);
        return;
      }

      if (finalFile !== f) {
        setImageInfo(
          `Compressed ${formatSize(f.size)} → ${formatSize(finalFile.size)}`
        );
      }
      setImageFile(finalFile);
    } finally {
      setCompressing(false);
    }
  };

  /* ================= AUTO CHECK ================= */
  useEffect(() => {
    if (!fromDate || !toDate) return;

    let cancelled = false;

    const runCheck = async () => {
      clearStatus(); // remove the old message when dates/sessions change
      setEligible(false);

      const error = validateDates();
      if (error) {
        showError(error);
        return;
      }

      try {
        setChecking(true);

        const response = await fetch(`${API_BASE_URL}/checkOdEligible`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            empId: user.employeeId,
            adminEmpId: user.adminId,
            onDutyFrom: format(fromDate, "dd-MMM-yyyy"),
            onDutyTo: format(toDate, "dd-MMM-yyyy"),
            sessionFrom,
            sessionTo,
            appliedOn: format(new Date(), "dd-MMM-yyyy"),
          }),
        });

        const result = await readResponse(response);
        if (cancelled) return;

        // 4xx / 5xx -> red message, form data is kept
        if (!response.ok) {
          showError(getApiMessage(response, result, "OD not allowed"));
          return;
        }

        // Success
        setEligible(true);
        showSuccess(result.data?.message || "Eligible");
      } catch (err) {
        if (!cancelled) showError(getNetworkMessage(err));
      } finally {
        if (!cancelled) setChecking(false);
      }
    };

    runCheck();

    // ignore stale responses when dates/sessions change quickly
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate, sessionFrom, sessionTo, totalDays]);

  /* ================= EXCEL TEMPLATE DOWNLOAD ================= */
  const exportAttendanceExcel = async () => {
    try {
      setExporting(true);
      const response = await fetch(`${API_BASE_URL}/download-template/${campus}`);

      if (!response.ok) {
        throw new Error("Failed to download Excel");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = "Excel.xlsx";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.URL.revokeObjectURL(url);

      toast.success("OD Excel downloaded successfully");
    } catch (error) {
      console.error(error);
      toast.error("Failed to download");
    } finally {
      setExporting(false);
    }
  };

  /* ================= SUBMIT ================= */
  // CHANGED: also waits while the image is being compressed
  const canSubmit =
    eligible &&
    !loading &&
    !checking &&
    !compressing &&
    !!excelFile &&
    !!imageFile;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    // validation errors only show a message; `eligible` stays true
    // so the user can fix the problem and submit again
    const error = validateAll();
    if (error) {
      showError(error);
      return;
    }

    try {
      setLoading(true);

      const onDutyDto = {
        empId: user.employeeId,
        adminEmpId: user.adminId,
        onDutyFrom: format(fromDate, "dd-MMM-yyyy"),
        onDutyTo: format(toDate, "dd-MMM-yyyy"),
        noOfDays: String(totalDays),
        sessionFrom,
        sessionTo,
        appliedOn: format(new Date(), "dd-MMM-yyyy"),
        reason: reason || "",
      };

      const formData = new FormData();
      formData.append(
        "onDutyDto",
        new Blob([JSON.stringify(onDutyDto)], { type: "application/json" })
      );
      formData.append("odForm", excelFile);
      formData.append("images", imageFile);

      // Do NOT set Content-Type: the browser adds multipart/form-data + boundary
      const response = await fetch(`${API_BASE_URL}/odApply`, {
        method: "POST",
        body: formData,
      });

      const result = await readResponse(response);

      // CHANGED: logs the real status + body for debugging, shows a friendly message to the user
      if (!response.ok) {
        console.error(
          `odApply failed: ${response.status}`,
          result.text?.slice(0, 500)
        );
        showError(
          getApiMessage(
            response,
            result,
            `Request failed (${response.status})`,
            true
          )
        );
        return;
      }

      showSuccess("OD applied successfully");
      toast.success("OD applied successfully ✅");

      setTimeout(() => {
        navigate("/faculty/my-leaves");
      }, 1200);
    } catch (err) {
      console.error("Request Error:", err);
      showError(getNetworkMessage(err)); // CHANGED: friendly network message
    } finally {
      setLoading(false);
    }
  };

  /* ================= UI ================= */
  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="bg-white rounded-2xl shadow-[0_6px_18px_rgba(0,0,0,0.08)] p-6 space-y-5">
        {/* TITLE + EXPORT */}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-800">Apply On Duty</h2>

          <button
            type="button"
            onClick={exportAttendanceExcel}
            disabled={loading || exporting}
            className="flex items-center gap-2 px-4 py-2 rounded-lg 
                       bg-gradient-to-r from-[#2b3c6b] to-[#3f548f] 
                       text-white text-sm font-medium
                       hover:opacity-90 transition shadow-sm
                       disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download size={16} />
            {exporting ? "Exporting..." : "Export"}
          </button>
        </div>

        {/* MESSAGE (color comes from status.type, not from `eligible`) */}
        {status.text && (
          <div
            role={status.type === "error" ? "alert" : "status"}
            className={`p-3 rounded-lg text-sm ${
              status.type === "success"
                ? "bg-green-100 text-green-700"
                : "bg-red-100 text-red-700"
            }`}
          >
            {status.text}
          </div>
        )}

        {checking && (
          <p className="text-sm text-gray-500">Checking eligibility...</p>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* DATES */}
          <div className="grid grid-cols-2 gap-4">
            <div className="relative">
              <CalendarDays
                className="absolute left-3 top-3 text-gray-400"
                size={16}
              />
              <DatePicker
                selected={fromDate}
                onChange={setFromDate}
                dateFormat="dd MMM yyyy"
                placeholderText="From Date"
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-gray-50 shadow-sm 
                           focus:outline-none focus:ring-2 focus:ring-[#3f548f]"
              />
            </div>

            <div className="relative">
              <CalendarDays
                className="absolute left-3 top-3 text-gray-400"
                size={16}
              />
              {/* maxDate={fromDate} limits OD to a single day.
                  Remove it if multi-day OD should be allowed. */}
              <DatePicker
                selected={toDate}
                onChange={setToDate}
                minDate={fromDate}
                maxDate={fromDate}
                dateFormat="dd MMM yyyy"
                placeholderText="To Date"
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-gray-50 shadow-sm 
                           focus:outline-none focus:ring-2 focus:ring-[#3f548f]"
              />
            </div>
          </div>

          {/* SESSIONS */}
          <div className="grid grid-cols-2 gap-4">
            <select
              value={sessionFrom}
              onChange={(e) => setSessionFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-50 shadow-sm 
                         focus:ring-2 focus:ring-[#3f548f]"
            >
              <option value="1">Session 1</option>
              <option value="2">Session 2</option>
            </select>

            <select
              value={sessionTo}
              onChange={(e) => setSessionTo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-50 shadow-sm 
                         focus:ring-2 focus:ring-[#3f548f]"
            >
              <option value="1">Session 1</option>
              <option value="2">Session 2</option>
            </select>
          </div>

          {/* TOTAL DAYS */}
          <div className="text-sm font-medium text-gray-700">
            Total Days: <span className="text-[#2b3c6b]">{totalDays}</span>
          </div>

          {/* REASON */}
          <div>
            <div className="relative">
              <FileText
                className="absolute left-3 top-3 text-gray-400"
                size={16}
              />
              <textarea
                placeholder="Reason (optional)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                maxLength={REASON_MAX}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-gray-50 shadow-sm 
                           focus:outline-none focus:ring-2 focus:ring-[#3f548f]"
              />
            </div>
            <p className="text-xs text-gray-400 text-right mt-1">
              {reason.length}/{REASON_MAX}
            </p>
          </div>

          {/* EXCEL UPLOAD */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Filled OD Excel <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <FileSpreadsheet
                className="absolute left-3 top-3 text-gray-400"
                size={16}
              />
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleExcelChange}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-gray-50 shadow-sm 
                           cursor-pointer"
              />
            </div>
            {excelError ? (
              <p className="text-xs text-red-600 mt-1">{excelError}</p>
            ) : excelFile ? (
              // CHANGED: shows the selected file size
              <p className="text-xs text-gray-500 mt-1">
                {excelFile.name} ({formatSize(excelFile.size)})
              </p>
            ) : (
              <p className="text-xs text-gray-400 mt-1">
                .xlsx or .xls, max {EXCEL_MAX_MB} MB
              </p>
            )}
          </div>

          {/* IMAGE UPLOAD */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Supporting image <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <ImageIcon
                className="absolute left-3 top-3 text-gray-400"
                size={16}
              />
              {/* CHANGED: accept uses extensions too (some phones give empty MIME type) */}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                disabled={compressing}
                className="w-full pl-10 pr-3 py-2 rounded-lg bg-gray-50 shadow-sm 
                           cursor-pointer disabled:opacity-60"
              />
            </div>
            {/* CHANGED: compressing / compressed / size messages */}
            {compressing ? (
              <p className="text-xs text-gray-500 mt-1">Compressing image...</p>
            ) : imageError ? (
              <p className="text-xs text-red-600 mt-1">{imageError}</p>
            ) : imageFile ? (
              <p className="text-xs text-gray-500 mt-1">
                {imageFile.name} ({formatSize(imageFile.size)})
                {imageInfo && (
                  <span className="text-green-600"> · {imageInfo}</span>
                )}
              </p>
            ) : (
              <p className="text-xs text-gray-400 mt-1">
                JPG, PNG or WEBP, large photos are compressed automatically
              </p>
            )}
          </div>

          {/* BUTTONS */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate("/faculty/dashboard")}
              className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              className="px-4 py-2 rounded-lg bg-[#2b3c6b] text-white 
                         hover:bg-[#3f548f] transition disabled:opacity-60 
                         disabled:cursor-not-allowed"
            >
              {loading ? "Submitting..." : "Apply OD"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ApplyOd;
