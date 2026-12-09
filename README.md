# library-management-system

## About the Project
The Library Management System is a web application
developed to simplify library operations.

## Technologies Used
- Node.js
- Express.js
- MongoDB
- Mongoose
- EJS
- HTML
- CSS
- Bootstrap

## Features
- Book Management
- Member Management
- Issue and Return Books
- Admin Dashboard
- Search and Filter Books
- Responsive User Interface

## Installation

1. Clone the repository.
2. Open the project folder in VS Code.
3. Install dependencies:

   npm install

4. Create a .env file with the required configuration.
5. Start the application:

   npm start

   If no start script is configured, use:
   node server.js

6. Open the local URL displayed by your server.

## Password Reset Email Configuration

The existing administrator login supports password recovery through an SMTP email provider. Add the following to the ignored `.env` file:

```env
APP_URL=http://localhost:3000
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
SMTP_FROM=IMRD Library <your-smtp-username>
```

Set `APP_URL` (or `APP_BASE_URL`) to the public base URL of the deployed application (without a trailing slash). The SMTP username and password can be provided as `SMTP_USER`/`SMTP_PASS` or `SMTP_USERNAME`/`SMTP_PASSWORD`. `MAIL_FROM_ADDRESS` and `MAIL_FROM_NAME` may be used instead of `SMTP_FROM` for the sender identity. Use the host, port, and secure-mode setting supplied by your mail provider. For Gmail, an App Password is required when using SMTP with two-step verification. Do not commit SMTP credentials. Reset links are single-use and expire after 15 minutes.

## Author
BCA Student
