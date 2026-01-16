from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File, Form, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
import secrets
import random
import string
import base64
from io import BytesIO
from PIL import Image
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT settings
SECRET_KEY = os.environ.get('SECRET_KEY', secrets.token_urlsafe(32))
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440

# Security
security = HTTPBearer()

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Create upload directories
UPLOAD_DIR = ROOT_DIR / 'uploads'
PROFILE_DIR = UPLOAD_DIR / 'profiles'
GATEPASS_DIR = UPLOAD_DIR / 'gatepasses'
BANNER_DIR = UPLOAD_DIR / 'banners'
for dir in [UPLOAD_DIR, PROFILE_DIR, GATEPASS_DIR, BANNER_DIR]:
    dir.mkdir(exist_ok=True, parents=True)

# Mock email storage
email_log = []

# ===== MODELS =====

class UserBase(BaseModel):
    name: str
    email: EmailStr
    mobile: str
    gender: str
    role: str

class StudentRegister(BaseModel):
    name: str
    hall_ticket: str
    student_mobile: str
    student_email: EmailStr
    parent_name: str
    parent_mobile: str
    gender: str
    password: str

class WardenRegister(BaseModel):
    name: str
    mobile: str
    email: EmailStr
    gender: str
    department: str
    password: str

class SecurityRegister(BaseModel):
    name: str
    email: EmailStr
    mobile: str
    duty_time: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str

class ChangePasswordRequest(BaseModel):
    old_password: Optional[str] = None
    new_password: str

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class VerifyOTPRequest(BaseModel):
    email: EmailStr
    otp: str

class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str
    new_password: str

class GatepassCreate(BaseModel):
    outing_date: str
    outing_time: str
    return_date: str
    return_time: str
    reason: str
    photo_data: str

class GatepassApproval(BaseModel):
    gatepass_id: str
    action: str
    remarks: Optional[str] = None

class BannerCreate(BaseModel):
    title: str
    description: str
    image_data: str

class UserUpdate(BaseModel):
    user_id: str
    status: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    username: str
    email: str
    name: str
    role: str
    mobile: str
    gender: str
    is_approved: bool = False
    must_change_password: bool = True
    created_at: str

class Gatepass(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    student_id: str
    student_name: str
    hall_ticket: str
    outing_date: str
    outing_time: str
    return_date: str
    return_time: str
    reason: str
    photo_url: str
    status: str
    warden_remarks: Optional[str] = None
    exit_time: Optional[str] = None
    return_time_actual: Optional[str] = None
    created_at: str

class Banner(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    description: str
    image_url: str
    is_active: bool
    created_at: str

# ===== HELPER FUNCTIONS =====

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def generate_temp_password(length: int = 12) -> str:
    chars = string.ascii_letters + string.digits + "!@#$%"
    return ''.join(secrets.choice(chars) for _ in range(length))

def generate_username(name: str, hall_ticket: str) -> str:
    clean_name = name.replace(" ", "")
    last_four = hall_ticket[-4:]
    return f"{clean_name}@{last_four}"

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def decode_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = decode_token(token)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def send_email(to: str, subject: str, body: str):
    email_log.append({
        "to": to,
        "subject": subject,
        "body": body,
        "sent_at": datetime.now(timezone.utc).isoformat()
    })
    logging.info(f"Email sent to {to}: {subject}")

def save_base64_image(base64_data: str, directory: Path, filename: str) -> str:
    try:
        img_data = base64.b64decode(base64_data.split(',')[1] if ',' in base64_data else base64_data)
        img = Image.open(BytesIO(img_data))
        filepath = directory / filename
        img.save(filepath, 'JPEG', quality=85)
        return f"/uploads/{directory.name}/{filename}"
    except Exception as e:
        logging.error(f"Error saving image: {e}")
        raise HTTPException(status_code=400, detail="Invalid image data")

# ===== AUTH ENDPOINTS =====

@api_router.post("/auth/register-student")
async def register_student(student: StudentRegister):
    existing = await db.users.find_one({"email": student.student_email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    username = generate_username(student.name, student.hall_ticket)
    hashed_pwd = hash_password(student.password)
    
    user_doc = {
        "id": str(uuid.uuid4()),
        "username": username,
        "email": student.student_email,
        "name": student.name,
        "role": "student",
        "mobile": student.student_mobile,
        "gender": student.gender,
        "hall_ticket": student.hall_ticket,
        "parent_name": student.parent_name,
        "parent_mobile": student.parent_mobile,
        "password": hashed_pwd,
        "is_approved": False,
        "must_change_password": False,
        "profile_pic": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    email_body = f"""
Dear {student.name},

Thank you for registering with the Hostel Gatepass Management System.

Your registration details:
Name: {student.name}
Username: {username}
Role: Student
Hall Ticket: {student.hall_ticket}

Your account is pending admin approval. You will receive another email once approved.

Best regards,
Hostel Management Team
"""
    send_email(student.student_email, "Registration Successful - Pending Approval", email_body)
    
    return {"message": "Registration successful. Please wait for admin approval.", "username": username}

@api_router.post("/auth/register-warden")
async def register_warden(warden: WardenRegister):
    existing = await db.users.find_one({"email": warden.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    temp_password = generate_temp_password()
    hashed_pwd = hash_password(temp_password)
    username = warden.email.split('@')[0]
    
    user_doc = {
        "id": str(uuid.uuid4()),
        "username": username,
        "email": warden.email,
        "name": warden.name,
        "role": "warden",
        "mobile": warden.mobile,
        "gender": warden.gender,
        "department": warden.department,
        "password": hashed_pwd,
        "is_approved": True,
        "must_change_password": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    email_body = f"""
Dear {warden.name},

Welcome to the Hostel Gatepass Management System.

Your account details:
Name: {warden.name}
Username: {username}
Role: Warden
Department: {warden.department}
Temporary Password: {temp_password}

Please login and change your password immediately.
Login URL: {os.environ.get('FRONTEND_URL', 'http://localhost:3000')}

Best regards,
Hostel Management Team
"""
    send_email(warden.email, "Warden Account Created", email_body)
    
    return {"message": "Warden registered. Credentials sent via email.", "username": username}

@api_router.post("/auth/register-security")
async def register_security(security_user: SecurityRegister):
    existing = await db.users.find_one({"email": security_user.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    temp_password = generate_temp_password()
    hashed_pwd = hash_password(temp_password)
    username = security_user.email.split('@')[0]
    
    user_doc = {
        "id": str(uuid.uuid4()),
        "username": username,
        "email": security_user.email,
        "name": security_user.name,
        "role": "security",
        "mobile": security_user.mobile,
        "gender": "male",
        "duty_time": security_user.duty_time,
        "password": hashed_pwd,
        "is_approved": True,
        "must_change_password": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    email_body = f"""
Dear {security_user.name},

Welcome to the Hostel Gatepass Management System.

Your account details:
Name: {security_user.name}
Username: {username}
Role: Security
Duty Time: {security_user.duty_time}
Temporary Password: {temp_password}

Please login and change your password immediately.
Login URL: {os.environ.get('FRONTEND_URL', 'http://localhost:3000')}

Best regards,
Hostel Management Team
"""
    send_email(security_user.email, "Security Account Created", email_body)
    
    return {"message": "Security registered. Credentials sent via email.", "username": username}

@api_router.post("/auth/login")
async def login(req: LoginRequest):
    user = await db.users.find_one({"username": req.username}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not verify_password(req.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if user["role"] == "student" and not user["is_approved"]:
        raise HTTPException(status_code=403, detail="Account pending admin approval")
    
    token = create_access_token({"sub": user["id"], "role": user["role"]})
    
    return {
        "token": token,
        "role": user["role"],
        "must_change_password": user.get("must_change_password", False),
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"]
        }
    }

@api_router.post("/auth/change-password")
async def change_password(req: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    if not current_user.get("must_change_password") and req.old_password:
        if not verify_password(req.old_password, current_user["password"]):
            raise HTTPException(status_code=400, detail="Incorrect old password")
    
    new_hashed = hash_password(req.new_password)
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"password": new_hashed, "must_change_password": False}}
    )
    
    return {"message": "Password changed successfully"}

@api_router.post("/auth/forgot-password")
async def forgot_password(req: ForgotPasswordRequest):
    user = await db.users.find_one({"email": req.email}, {"_id": 0})
    if not user:
        return {"message": "If email exists, OTP will be sent"}
    
    otp = ''.join([str(random.randint(0, 9)) for _ in range(6)])
    expiry = datetime.now(timezone.utc) + timedelta(minutes=5)
    
    await db.otps.update_one(
        {"email": req.email},
        {"$set": {"otp": otp, "expiry": expiry.isoformat(), "attempts": 0}},
        upsert=True
    )
    
    email_body = f"""
Dear {user['name']},

Your OTP for password reset is: {otp}

This OTP is valid for 5 minutes.

If you did not request this, please ignore this email.

Best regards,
Hostel Management Team
"""
    send_email(req.email, "Password Reset OTP", email_body)
    
    return {"message": "OTP sent to your email"}

@api_router.post("/auth/verify-otp")
async def verify_otp(req: VerifyOTPRequest):
    otp_doc = await db.otps.find_one({"email": req.email}, {"_id": 0})
    if not otp_doc:
        raise HTTPException(status_code=400, detail="Invalid OTP")
    
    if otp_doc["attempts"] >= 3:
        raise HTTPException(status_code=400, detail="Maximum attempts exceeded")
    
    if datetime.fromisoformat(otp_doc["expiry"]) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="OTP expired")
    
    if otp_doc["otp"] != req.otp:
        await db.otps.update_one({"email": req.email}, {"$inc": {"attempts": 1}})
        raise HTTPException(status_code=400, detail="Invalid OTP")
    
    return {"message": "OTP verified"}

@api_router.post("/auth/reset-password")
async def reset_password(req: ResetPasswordRequest):
    otp_doc = await db.otps.find_one({"email": req.email}, {"_id": 0})
    if not otp_doc or otp_doc["otp"] != req.otp:
        raise HTTPException(status_code=400, detail="Invalid request")
    
    if datetime.fromisoformat(otp_doc["expiry"]) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="OTP expired")
    
    new_hashed = hash_password(req.new_password)
    await db.users.update_one(
        {"email": req.email},
        {"$set": {"password": new_hashed}}
    )
    
    await db.otps.delete_one({"email": req.email})
    
    return {"message": "Password reset successful"}

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user

# ===== STUDENT ENDPOINTS =====

@api_router.post("/students/upload-profile")
async def upload_profile_pic(photo_data: str = Form(...), current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can upload profile pics")
    
    filename = f"{current_user['id']}.jpg"
    photo_url = save_base64_image(photo_data, PROFILE_DIR, filename)
    
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"profile_pic": photo_url}}
    )
    
    return {"message": "Profile picture uploaded", "photo_url": photo_url}

@api_router.post("/students/gatepass")
async def create_gatepass(gatepass: GatepassCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can create gatepasses")
    
    if not current_user.get("is_approved"):
        raise HTTPException(status_code=403, detail="Account not approved yet")
    
    gatepass_id = str(uuid.uuid4())
    filename = f"{gatepass_id}.jpg"
    photo_url = save_base64_image(gatepass.photo_data, GATEPASS_DIR, filename)
    
    gatepass_doc = {
        "id": gatepass_id,
        "student_id": current_user["id"],
        "student_name": current_user["name"],
        "hall_ticket": current_user.get("hall_ticket", ""),
        "student_gender": current_user["gender"],
        "outing_date": gatepass.outing_date,
        "outing_time": gatepass.outing_time,
        "return_date": gatepass.return_date,
        "return_time": gatepass.return_time,
        "reason": gatepass.reason,
        "photo_url": photo_url,
        "status": "pending",
        "warden_remarks": None,
        "exit_time": None,
        "return_time_actual": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.gatepasses.insert_one(gatepass_doc)
    
    return {"message": "Gatepass request submitted", "gatepass_id": gatepass_id}

@api_router.get("/students/gatepasses")
async def get_student_gatepasses(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can view their gatepasses")
    
    gatepasses = await db.gatepasses.find(
        {"student_id": current_user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    
    return gatepasses

# ===== WARDEN ENDPOINTS =====

@api_router.get("/warden/pending-requests")
async def get_pending_requests(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "warden":
        raise HTTPException(status_code=403, detail="Only wardens can access this")
    
    department = current_user.get("department", "boys hostel").lower()
    gender_filter = "male" if "boy" in department else "female"
    
    gatepasses = await db.gatepasses.find(
        {"status": "pending", "student_gender": gender_filter},
        {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    
    for gatepass in gatepasses:
        student = await db.users.find_one({"id": gatepass["student_id"]}, {"_id": 0})
        if student:
            gatepass["student_mobile"] = student.get("mobile", "")
            gatepass["student_email"] = student.get("email", "")
            gatepass["parent_name"] = student.get("parent_name", "")
            gatepass["parent_mobile"] = student.get("parent_mobile", "")
    
    return gatepasses

@api_router.post("/warden/approve-gatepass")
async def approve_gatepass(approval: GatepassApproval, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "warden":
        raise HTTPException(status_code=403, detail="Only wardens can approve gatepasses")
    
    new_status = "approved" if approval.action == "approve" else "rejected"
    
    await db.gatepasses.update_one(
        {"id": approval.gatepass_id},
        {"$set": {
            "status": new_status,
            "warden_remarks": approval.remarks,
            "warden_id": current_user["id"],
            "warden_name": current_user["name"],
            "approved_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return {"message": f"Gatepass {new_status}"}

@api_router.get("/warden/all-gatepasses")
async def get_warden_all_gatepasses(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "warden":
        raise HTTPException(status_code=403, detail="Only wardens can access this")
    
    department = current_user.get("department", "boys hostel").lower()
    gender_filter = "male" if "boy" in department else "female"
    
    gatepasses = await db.gatepasses.find(
        {"student_gender": gender_filter},
        {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    
    return gatepasses

# ===== SECURITY ENDPOINTS =====

@api_router.get("/security/approved-gatepasses")
async def get_approved_gatepasses(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "security":
        raise HTTPException(status_code=403, detail="Only security can access this")
    
    gatepasses = await db.gatepasses.find(
        {"status": "approved"},
        {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    
    for gatepass in gatepasses:
        student = await db.users.find_one({"id": gatepass["student_id"]}, {"_id": 0})
        if student:
            gatepass["profile_pic"] = student.get("profile_pic")
    
    return gatepasses

@api_router.post("/security/mark-exit")
async def mark_exit(gatepass_id: str = Form(...), current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "security":
        raise HTTPException(status_code=403, detail="Only security can mark exits")
    
    await db.gatepasses.update_one(
        {"id": gatepass_id},
        {"$set": {
            "status": "out",
            "exit_time": datetime.now(timezone.utc).isoformat(),
            "exit_by": current_user["name"]
        }}
    )
    
    return {"message": "Exit marked successfully"}

@api_router.post("/security/mark-return")
async def mark_return(gatepass_id: str = Form(...), current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "security":
        raise HTTPException(status_code=403, detail="Only security can mark returns")
    
    await db.gatepasses.update_one(
        {"id": gatepass_id},
        {"$set": {
            "status": "returned",
            "return_time_actual": datetime.now(timezone.utc).isoformat(),
            "return_by": current_user["name"]
        }}
    )
    
    return {"message": "Return marked successfully"}

@api_router.get("/security/dashboard-stats")
async def get_security_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "security":
        raise HTTPException(status_code=403, detail="Only security can access this")
    
    students_out = await db.gatepasses.count_documents({"status": "out"})
    students_returned = await db.gatepasses.count_documents({"status": "returned"})
    
    total_students = await db.users.count_documents({"role": "student", "is_approved": True})
    students_in = total_students - students_out
    
    out_gatepasses = await db.gatepasses.find({"status": "out"}, {"_id": 0}).to_list(1000)
    
    not_returned = []
    for gatepass in out_gatepasses:
        expected = datetime.fromisoformat(f"{gatepass['return_date']}T{gatepass['return_time']}:00")
        if expected < datetime.now(timezone.utc):
            not_returned.append(gatepass)
    
    return {
        "students_out": students_out,
        "students_in": students_in,
        "students_returned_today": students_returned,
        "not_returned": len(not_returned),
        "not_returned_list": not_returned
    }

# ===== ADMIN ENDPOINTS =====

@api_router.get("/admin/pending-students")
async def get_pending_students(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    students = await db.users.find(
        {"role": "student", "is_approved": False},
        {"_id": 0}
    ).to_list(1000)
    
    return students

@api_router.post("/admin/approve-student")
async def approve_student(user_update: UserUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    is_approved = user_update.status == "approved"
    
    result = await db.users.update_one(
        {"id": user_update.user_id, "role": "student"},
        {"$set": {"is_approved": is_approved}}
    )
    
    if result.modified_count:
        user = await db.users.find_one({"id": user_update.user_id}, {"_id": 0})
        if user and is_approved:
            email_body = f"""
Dear {user['name']},

Congratulations! Your student account has been approved.

You can now login and start using the Hostel Gatepass Management System.

Login URL: {os.environ.get('FRONTEND_URL', 'http://localhost:3000')}
Username: {user['username']}

Best regards,
Hostel Management Team
"""
            send_email(user["email"], "Account Approved", email_body)
    
    return {"message": f"Student {user_update.status}"}

@api_router.get("/admin/all-users")
async def get_all_users(role: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    query = {}
    if role:
        query["role"] = role
    
    users = await db.users.find(query, {"_id": 0, "password": 0}).to_list(1000)
    return users

@api_router.post("/admin/toggle-user")
async def toggle_user_status(user_update: UserUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    is_active = user_update.status == "active"
    
    await db.users.update_one(
        {"id": user_update.user_id},
        {"$set": {"is_active": is_active}}
    )
    
    return {"message": f"User {user_update.status}"}

@api_router.post("/admin/banner")
async def create_banner(banner: BannerCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    banner_id = str(uuid.uuid4())
    filename = f"{banner_id}.jpg"
    image_url = save_base64_image(banner.image_data, BANNER_DIR, filename)
    
    banner_doc = {
        "id": banner_id,
        "title": banner.title,
        "description": banner.description,
        "image_url": image_url,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.banners.insert_one(banner_doc)
    
    return {"message": "Banner created", "banner_id": banner_id}

@api_router.get("/admin/banners")
async def get_all_banners(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    banners = await db.banners.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return banners

@api_router.post("/admin/banner/toggle")
async def toggle_banner(banner_id: str = Form(...), current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    banner = await db.banners.find_one({"id": banner_id}, {"_id": 0})
    if not banner:
        raise HTTPException(status_code=404, detail="Banner not found")
    
    await db.banners.update_one(
        {"id": banner_id},
        {"$set": {"is_active": not banner["is_active"]}}
    )
    
    return {"message": "Banner toggled"}

@api_router.get("/banners/active")
async def get_active_banners():
    banners = await db.banners.find({"is_active": True}, {"_id": 0}).sort("created_at", -1).to_list(10)
    return banners

@api_router.get("/admin/analytics")
async def get_analytics(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    gender: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    query = {}
    if start_date:
        query["created_at"] = {"$gte": start_date}
    if end_date:
        query.setdefault("created_at", {})["$lte"] = end_date
    if status:
        query["status"] = status
    if gender:
        query["student_gender"] = gender
    
    gatepasses = await db.gatepasses.find(query, {"_id": 0}).to_list(10000)
    
    total_students = await db.users.count_documents({"role": "student", "is_approved": True})
    students_out = await db.gatepasses.count_documents({"status": "out"})
    
    return {
        "total_gatepasses": len(gatepasses),
        "total_students": total_students,
        "students_inside": total_students - students_out,
        "students_outside": students_out,
        "gatepasses": gatepasses
    }

@api_router.get("/admin/export-excel")
async def export_excel(
    status: Optional[str] = Query(None),
    gender: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    query = {}
    if status:
        query["status"] = status
    if gender:
        query["student_gender"] = gender
    
    gatepasses = await db.gatepasses.find(query, {"_id": 0}).to_list(10000)
    
    wb = Workbook()
    ws = wb.active
    ws.title = "Gatepasses"
    
    headers = ["ID", "Student Name", "Hall Ticket", "Outing Date", "Outing Time", 
               "Return Date", "Return Time", "Reason", "Status", "Exit Time", "Return Time Actual"]
    ws.append(headers)
    
    for idx, gp in enumerate(gatepasses, start=2):
        ws.append([
            gp.get("id", ""),
            gp.get("student_name", ""),
            gp.get("hall_ticket", ""),
            gp.get("outing_date", ""),
            gp.get("outing_time", ""),
            gp.get("return_date", ""),
            gp.get("return_time", ""),
            gp.get("reason", ""),
            gp.get("status", ""),
            gp.get("exit_time", ""),
            gp.get("return_time_actual", "")
        ])
    
    filename = f"gatepasses_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    filepath = UPLOAD_DIR / filename
    wb.save(filepath)
    
    return {"message": "Excel exported", "filename": filename, "path": str(filepath)}

@api_router.post("/admin/bulk-import")
async def bulk_import(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    contents = await file.read()
    wb = load_workbook(filename=BytesIO(contents))
    ws = wb.active
    
    imported = 0
    for row in ws.iter_rows(min_row=2, values_only=True):
        if not row[0]:
            continue
        
        name, hall_ticket, email, mobile, parent_name, parent_mobile, gender = row[:7]
        
        existing = await db.users.find_one({"email": email})
        if existing:
            continue
        
        username = generate_username(name, hall_ticket)
        temp_password = generate_temp_password()
        hashed_pwd = hash_password(temp_password)
        
        user_doc = {
            "id": str(uuid.uuid4()),
            "username": username,
            "email": email,
            "name": name,
            "role": "student",
            "mobile": mobile,
            "gender": gender.lower(),
            "hall_ticket": hall_ticket,
            "parent_name": parent_name,
            "parent_mobile": parent_mobile,
            "password": hashed_pwd,
            "is_approved": True,
            "must_change_password": True,
            "profile_pic": None,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.users.insert_one(user_doc)
        
        email_body = f"""
Dear {name},

Welcome to the Hostel Gatepass Management System.

Your account details:
Name: {name}
Username: {username}
Hall Ticket: {hall_ticket}
Temporary Password: {temp_password}

Please login and change your password immediately.
Login URL: {os.environ.get('FRONTEND_URL', 'http://localhost:3000')}

Best regards,
Hostel Management Team
"""
        send_email(email, "Student Account Created", email_body)
        imported += 1
    
    return {"message": f"Imported {imported} students"}

# ===== UTILITY ENDPOINTS =====

@api_router.get("/email-logs")
async def get_email_logs(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return email_log[-50:]

@api_router.get("/")
async def root():
    return {"message": "Hostel Gatepass Management API"}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup():
    admin_exists = await db.users.find_one({"role": "admin"})
    if not admin_exists:
        admin_doc = {
            "id": str(uuid.uuid4()),
            "username": "admin",
            "email": "admin@hostel.com",
            "name": "System Admin",
            "role": "admin",
            "mobile": "1234567890",
            "gender": "male",
            "password": hash_password("Admin@123"),
            "is_approved": True,
            "must_change_password": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(admin_doc)
        logger.info("Admin user created: username=admin, password=Admin@123")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
