# AccessBridge AI — Phase 2.1 Backend Connectivity & CORS Report

**Document Date:** 2026-10-26  
**Engineering Phase:** Phase 2.1 — Backend Connectivity & Configuration Verification  
**Status:** Resolved & Verified  
**Workspace Root:** `D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai`  

---

## 1. Problem Statement & Error Analysis

When starting the backend service via:
```powershell
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
the FastAPI service terminated during startup with:
```text
pydantic_settings.exceptions.SettingsError: error parsing value for field "cors_origins" from source "DotEnvSettingsSource"
```
Consequently, the frontend running at `http://127.0.0.1:5173` was unable to establish an HTTP connection with `http://127.0.0.1:8000`, surfacing:
```text
Connection Failed — Failed to fetch
```

---

## 2. Root Cause Investigation

### A. How Pydantic Settings 2.x Parses `.env` Fields
In `pydantic-settings >= 2.2.0`, `DotEnvSettingsSource` reads environment files into key-value pairs. 
- When a field is typed strictly as a complex collection (such as `cors_origins: List[str]`), `DotEnvSettingsSource.prepare_field_value` expects the string value to be a valid JSON-encoded string (e.g. `'["http://localhost:5173"]'`).
- If the environment file contains a comma-separated string (e.g. `CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`), `json.loads` fails with `json.decoder.JSONDecodeError`.
- `pydantic-settings` catches this exception and raises a `SettingsError` **before** standard `@field_validator(..., mode="before")` methods on the model are invoked.

### B. Two-Fold Incompatibility
1. **Environment File Formatting:** `.env` and `.env.example` used comma-separated plain text instead of JSON-array syntax.
2. **Settings Field Typing:** `cors_origins` was annotated strictly as `List[str]`, preventing Pydantic Settings from allowing plain string fallback before field validation.

---

## 3. Implemented Engineering Fixes

### 1. Robust Field Annotation in `backend/app/config.py`
Updated `cors_origins` type annotation to `Union[List[str], str]`. 
- By allowing `str` in the union, `DotEnvSettingsSource` no longer forces JSON deserialization if a user provides a plain comma-separated string.
- Upgraded the `@field_validator("cors_origins", mode="before")` to handle:
  * Valid JSON array strings (e.g., `'["http://localhost:5173", "http://127.0.0.1:5173"]'`).
  * Comma-separated strings (e.g., `'http://localhost:5173, http://127.0.0.1:5173'`).
  * Single origin strings (e.g., `'http://localhost:5173'`).
  * Python list, tuple, and set inputs.
  * Empty strings and whitespace.
- Guarantees that the validated `settings.cors_origins` attribute is **always** returned as a clean `List[str]`.

### 2. Standardized JSON Array Format in `.env` and `.env.example`
Updated both configuration files to use explicit JSON array syntax:
```env
CORS_ORIGINS=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174", "http://localhost:3000", "http://127.0.0.1:3000"]
```

### 3. Middleware Defense-in-Depth in `backend/app/main.py`
Ensured `allow_origins` passed to `CORSMiddleware` is explicitly cast to `list`:
```python
cors_origins_list = (
    list(settings.cors_origins)
    if isinstance(settings.cors_origins, (list, tuple, set))
    else [str(settings.cors_origins)]
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins_list,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)
```

### 4. Regression Test Suite in `backend/tests/test_config.py`
Implemented 6 automated tests:
1. `test_settings_default_instantiation`: Verifies clean instantiation with active `.env`.
2. `test_settings_json_array_string_parsing`: Verifies JSON array string parsing.
3. `test_settings_comma_separated_string_parsing`: Verifies comma-separated string parsing without `SettingsError`.
4. `test_settings_python_list_input`: Verifies preservation of native list inputs.
5. `test_settings_empty_string_input`: Verifies safe handling of empty strings.
6. `test_cors_headers_on_api_request`: Verifies CORS preflight `OPTIONS` and `GET` responses return `access-control-allow-origin: http://127.0.0.1:5173` and `http://localhost:5173`.

---

## 4. Files Changed

| File | Change Type | Purpose |
| :--- | :--- | :--- |
| `backend/app/config.py` | Modified | `Union[List[str], str]` typing and multi-format `parse_cors_origins` validator. |
| `backend/.env` | Modified | Formatted `CORS_ORIGINS` as valid JSON array. |
| `backend/.env.example` | Modified | Formatted template `CORS_ORIGINS` as valid JSON array. |
| `backend/app/main.py` | Modified | Added explicit list coercion for `allow_origins` in `CORSMiddleware`. |
| `backend/tests/test_config.py` | **New** | Regression test suite covering settings parsing, `.env` loading, and CORS headers. |

---

## 5. Restart Commands & Verification Instructions

### Step 1: Start Backend
In PowerShell (`D:\Mathadi_Saketh\Projects\Smart_Communicative_Ai\backend`):
```powershell
.\.venv\Scripts\Activate.ps1
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
Expected output:
```text
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Started reloader process
INFO:     Application startup complete.
```

### Step 2: Run Backend Regression Test Suite
In a separate PowerShell terminal in `backend`:
```powershell
.\.venv\Scripts\Activate.ps1
pytest -v tests/test_config.py
```
All 6 test cases will pass.

### Step 3: Verify Endpoints
1. Health check: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)
2. Readiness check: [http://127.0.0.1:8000/api/ready](http://127.0.0.1:8000/api/ready)
3. Swagger Docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
4. Frontend UI: [http://127.0.0.1:5173/](http://127.0.0.1:5173/)
   - Top indicator shows: `🟢 Connected (Session: SESS-XXXXXXXX)`.
