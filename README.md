# Smart Teacher Attendance Management System

A complete, professional, secure, full-stack Smart Teacher Attendance Management System for schools using dynamic QR code technology.

## Features

### Core Features
- **Dynamic QR Code Attendance**: QR codes refresh every 10 seconds for secure attendance tracking
- **Role-Based Access Control**: Administrator, Head Teacher, and Teacher roles with different permissions
- **Teacher Registration & Approval Workflow**: Teachers register, admins approve/reject accounts
- **Real-time Attendance Monitoring**: Live dashboard updates via Socket.IO
- **Automatic Status Calculation**: Present/Late/Absent based on configurable schedules
- **Check-in & Check-out**: Track both arrival and departure times
- **Leave Management**: Submit, approve, and track leave requests
- **Notifications**: Real-time notifications for attendance, approvals, and more
- **Audit Logging**: Comprehensive audit trail for all actions

### User Roles

#### Administrator
- Full system control
- Manage teacher accounts and approvals
- Create/manage departments
- Configure school settings and schedules
- Start/stop attendance sessions
- Generate and display dynamic QR codes
- Real-time attendance monitoring
- Attendance reports and analytics
- Leave request management
- Manual attendance corrections
- Audit logs and notifications

#### Head Teacher
- View attendance dashboard
- Monitor present/late/absent teachers
- View attendance history and reports
- Approve/recommend leave requests

#### Teacher
- Register and manage account
- Scan QR codes for attendance
- View personal attendance history
- Submit leave requests
- Receive notifications

## Technology Stack

### Frontend
- React.js 18
- Tailwind CSS
- React Router DOM
- Axios
- React Context API
- Recharts for analytics
- Lucide React icons
- HTML5 QR Code scanner
- React Hot Toast for notifications

### Backend
- Node.js
- Express.js
- MongoDB with Mongoose
- JWT Authentication
- bcrypt for password hashing
- Socket.IO for real-time updates
- Express Validator
- Rate limiting

### QR Code Technology
- Dynamic QR code generation (10-second refresh)
- Backend-generated secure tokens
- Server-side validation
- Cryptographically secure tokens

## Project Structure

```
smart-teacher-attendance/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── App.js
│   │   └── index.js
│   ├── package.json
│   ├── tailwind.config.js
│   └── postcss.config.js
├── .env.example
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB 6+
- npm or yarn

### Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env with your configuration
npm install
npm run dev
```

### Frontend Setup

```bash
cd frontend
npm install
npm start
```

### Environment Variables

Create a `.env` file in the backend directory:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/smart-teacher-attendance
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d
JWT_REFRESH_SECRET=your-refresh-token-secret-change-in-production
JWT_REFRESH_EXPIRES_IN=30d
FRONTEND_URL=http://localhost:3000
QR_REFRESH_INTERVAL=10000
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Teacher registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/change-password` - Change password

### Teachers (Admin/Head Teacher)
- `GET /api/teachers` - List all teachers (with pagination, filters)
- `GET /api/teachers/stats` - Get teacher statistics
- `GET /api/teachers/:id` - Get teacher by ID
- `PUT /api/teachers/:id/approve` - Approve teacher (Admin)
- `PUT /api/teachers/:id/reject` - Reject teacher (Admin)
- `PUT /api/teachers/:id/suspend` - Suspend teacher (Admin)
- `PUT /api/teachers/:id/reactivate` - Reactivate teacher (Admin)
- `PUT /api/teachers/:id` - Update teacher (Admin)
- `DELETE /api/teachers/:id` - Delete teacher (Admin)

### Departments (Admin)
- `GET /api/departments` - List all departments
- `GET /api/departments/:id` - Get department by ID
- `POST /api/departments` - Create department
- `PUT /api/departments/:id` - Update department
- `DELETE /api/departments/:id` - Delete department

### School Settings (Admin)
- `GET /api/school-settings` - Get school settings
- `PUT /api/school-settings` - Update school settings

## Security Features

- Secure password hashing with bcrypt (12 rounds)
- JWT access tokens (7-day expiry) with refresh tokens (30-day expiry)
- HttpOnly secure cookies for token storage
- Role-based authorization middleware
- Rate limiting on auth endpoints
- Input validation and sanitization
- Audit logging for all actions
- Secure QR token validation
- Protection against replay attacks
- CORS configuration

## QR Code Attendance Flow

1. Admin starts attendance session (Morning/Afternoon)
2. Backend generates cryptographically secure QR token
3. Frontend displays QR code, refreshes every 10 seconds
4. Teacher scans QR code using smartphone
5. Frontend sends token to backend
6. Backend validates token, checks session, teacher status
7. Backend records attendance with server timestamp
8. Real-time update sent to admin dashboard via Socket.IO

## Attendance Status Calculation

- **Present**: Check-in before or at start time + grace period
- **Late**: Check-in after grace period but before closing time
- **Absent**: No valid check-in after closing time (unless on approved leave)

## License

MIT License - feel free to use for your school or organization.