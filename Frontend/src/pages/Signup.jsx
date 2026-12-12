import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_URL } from "../config";
import { usePrompt } from '../context/PromptContext'
import { useSEO } from '../utils/seo'
import './Signup.css'

function Signup() {
    useSEO({
        title: 'Create Account | Academic Arc',
        description: 'Create an Academic Arc account to share your writing, poetry, art, music, and performances.',
        path: '/signup',
        noindex: true,
    })
    const navigate = useNavigate()
    const { showAlert } = usePrompt()

    // Redirect already signed-in users away from the signup page
    useEffect(() => {
        const token = localStorage.getItem('access_token')
        if (!token) return

        fetch(`${API_URL}/auth/me`, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        })
            .then((res) => {
                if (res.ok) {
                    return res.json()
                }
                if (res.status === 401 || res.status === 403) {
                    localStorage.removeItem('access_token')
                    localStorage.removeItem('user_info')
                }
                throw new Error('Not authenticated')
            })
            .then((data) => {
                localStorage.setItem('user_info', JSON.stringify(data))
                if (data.role === 'admin') {
                    navigate('/admin', { replace: true })
                } else {
                    navigate('/dashboard', { replace: true })
                }
            })
            .catch(() => {
                // Ignore network error or expired token; stay on signup page
            })
    }, [navigate])

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        is_student: true,
        dob: '',
        school: '',
        student_class: '',
        security_questions: [
            {
                question_key: '',
                answer: '',
            },
            {
                question_key: '',
                answer: '',
            },
            {
                question_key: '',
                answer: '',
            },
        ],
    })

    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)

    const handleChange = (e) => {
        const { name, value } = e.target

        setFormData({
            ...formData,
            [name]: value,
        })
    }

    const handleStudentChange = (value) => {
        setFormData({
            ...formData,
            is_student: value,
        })
    }

    const handleSecurityQuestionChange = (index, field, value) => {
        const updatedQuestions = [...formData.security_questions]

        updatedQuestions[index] = {
            ...updatedQuestions[index],
            [field]: value,
        }

        setFormData({
            ...formData,
            security_questions: updatedQuestions,
        })
    }

    const getAvailableQuestions = (currentIndex) => {
        const selectedKeys = formData.security_questions
            .map((question, index) =>
                index !== currentIndex
                    ? question.question_key
                    : null
            )
            .filter(Boolean)

        return [
            {
                key: 'childhood_friend',
                label: 'What was the name of your childhood best friend?',
            },
            {
                key: 'first_school',
                label: 'What was the name of your first school?',
            },
            {
                key: 'favorite_teacher',
                label: 'What was the name of your favorite teacher?',
            },
            {
                key: 'favorite_book',
                label: 'What was the title of your favorite book as a child?',
            },
            {
                key: 'birth_city',
                label: 'What city were you born in?',
            },
            {
                key: 'first_pet',
                label: 'What was the name of your first pet?',
            },
            {
                key: 'favorite_subject',
                label: 'What was your favorite subject in school?',
            },
            {
                key: 'dream_job',
                label: 'What did you want to be when you grew up?',
            },
        ].filter(question =>
            !selectedKeys.includes(question.key)
        )
    }

    const handleSignup = async (e) => {
        e.preventDefault()

        if (!formData.email && !formData.phone) {
            showAlert('Please enter either an email address or phone number', 'warning')
            return
        }

        if (formData.password.length < 8) {
            return
        }

        if (
            formData.confirmPassword &&
            formData.password !== formData.confirmPassword
        ) {
            return
        }

        try {
            const dataToSend = {
                name: formData.name,
                email: formData.email || null,
                phone: formData.phone || null,
                password: formData.password,
                is_student: formData.is_student,
                dob: formData.dob,
                security_questions: formData.security_questions,
            }

            if (formData.is_student) {
                dataToSend.school = formData.school
                dataToSend.student_class = formData.student_class
            }

            const response = await fetch(
                `${API_URL}/auth/signup`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(dataToSend),
                }
            )

            const data = await response.json()

            console.log(data)

            if (!response.ok) {
                console.error('Signup error:', data)
                showAlert(data.detail || 'Signup failed. Please check your information.', 'error')
                return
            }

            localStorage.setItem('access_token', data.access_token)

            await showAlert({
                title: 'Welcome to Academic Arc!',
                message: 'Your account has been created successfully.',
                type: 'success'
            })
            navigate('/')
        } catch (error) {
            console.error(error)
            showAlert('Could not connect to the backend', 'error')
        }
    }

    return (
        <div className="signup-page">

            {/* LEFT SIDE */}
            <div className="signup-left">

                <div className="signup-left-content">

                    <div className="signup-quote-mark">"</div>

                    <h2>
                        Education is the foundation of Society.
                    </h2>

                    <div className="signup-stats">

                        <div className="signup-stat-card">
                            <strong>1,240+</strong>
                            <span>Writings Published</span>
                        </div>

                        <div className="signup-stat-card">
                            <strong>86</strong>
                            <span>Schools</span>
                        </div>

                        <div className="signup-stat-card">
                            <strong>36</strong>
                            <span>Total</span>
                        </div>

                    </div>

                </div>

            </div>


            {/* RIGHT SIDE */}
            <div className="signup-right">

                  <button
                      type="button"
                      className="auth-home-button"
                      onClick={() => navigate('/')}
                  >
                      ← Go Back
                  </button>

                <div className="signup-container">

                    <h1>Join Us Today!</h1>

                    <p className="signup-subtitle">
                        Create an account and share your writing
                    </p>


                    {/* Login / Signup tabs */}
                    <div className="auth-tabs">

                        <button
                            type="button"
                            className="auth-tab"
                            onClick={() => navigate('/login')}
                        >
                            Login
                        </button>

                        <button
                            type="button"
                            className="auth-tab active"
                        >
                            Sign Up
                        </button>

                    </div>


                    <form onSubmit={handleSignup}>

                        {/* Full Name */}
                        <div className="signup-field">
                            <label>
                                Full Name
                                <span className="required">*</span>
                            </label>

                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Enter your full name"
                                required
                            />
                        </div>


                        {/* Student status */}
                        <div className="signup-field">
                            <label>
                                Are you a student?
                                <span className="required">*</span>
                            </label>

                            <div className="student-options">

                                <button
                                    type="button"
                                    className={
                                        formData.is_student
                                            ? 'student-option selected'
                                            : 'student-option'
                                    }
                                    onClick={() =>
                                        handleStudentChange(true)
                                    }
                                >
                                    Yes, I'm a student
                                </button>

                                <button
                                    type="button"
                                    className={
                                        !formData.is_student
                                            ? 'student-option selected'
                                            : 'student-option'
                                    }
                                    onClick={() =>
                                        handleStudentChange(false)
                                    }
                                >
                                    No, I'm not
                                </button>

                            </div>
                        </div>


                        {/* Student-only fields */}
                        {formData.is_student && (
                            <div className="signup-row">

                                <div className="signup-field">
                                    <label>
                                        Class
                                        <span className="required">*</span>
                                    </label>

                                    <input
                                        type="text"
                                        name="student_class"
                                        value={formData.student_class}
                                        onChange={handleChange}
                                        placeholder="Enter your class"
                                        required
                                    />
                                </div>

                                <div className="signup-field">
                                    <label>
                                        School
                                        <span className="required">*</span>
                                    </label>

                                    <input
                                        type="text"
                                        name="school"
                                        value={formData.school}
                                        onChange={handleChange}
                                        placeholder="Enter your school"
                                        required
                                    />
                                </div>

                            </div>
                        )}


                        {/* Email */}
                        <div className="signup-field">
                            <label>
                                Email
                            </label>

                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="Enter your email"
                            />
                            <p className="field-requirement">
                                Enter a valid email address.
                            </p>
                        </div>


                        {/* Phone + DOB */}
                        <div className="signup-row">

                            <div className="signup-field">
                                <label>
                                    Phone Number
                                </label>

                                <input
                                    type="tel"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder="Enter your phone number"
                                />
                                <p className="field-requirement">
                                    Enter a phone number between 10 and 15 digits.
                                </p>
                            </div>

                            <div className="signup-field">
                                <label>
                                    Date of Birth
                                    <span className="required">*</span>
                                </label>

                                <input
                                    type="date"
                                    name="dob"
                                    value={formData.dob}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                        </div>


                        {/* Password + Confirm Password */}
                        <div className="signup-row">

                            <div className="signup-field">
                                <label>
                                    Password
                                    <span className="required">*</span>
                                </label>

                                <div className="password-wrapper">
                                    <input
                                        type={
                                            showPassword
                                                ? 'text'
                                                : 'password'
                                        }
                                        name="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        placeholder="Enter password"
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() =>
                                            setShowPassword(!showPassword)
                                        }
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? (
                                            <svg
                                                width="20"
                                                height="20"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.8"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
                                                <circle cx="12" cy="12" r="3" />
                                            </svg>
                                        ) : (
                                            <svg
                                                width="20"
                                                height="20"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.8"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <path d="M3 3l18 18" />
                                                <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                                                <path d="M9.9 4.2A10.7 10.7 0 0 1 12 4c6.5 0 10 8 10 8a17.7 17.7 0 0 1-3.2 4.4" />
                                                <path d="M6.6 6.6C3.7 8.5 2 12 2 12s3.5 8 10 8c1.4 0 2.7-.3 3.9-.8" />
                                            </svg>
                                        )}
                                    </button>
                                </div>

                                <p className="password-requirement">
                                    Password must be at least 8 characters long.
                                </p>

                            </div>


                            <div className="signup-field">
                                <label>
                                    Confirm Password
                                    <span className="required">*</span>
                                </label>

                                <div className="password-wrapper">
                                    <input
                                        type={
                                            showConfirmPassword
                                                ? 'text'
                                                : 'password'
                                        }
                                        name="confirmPassword"
                                        value={formData.confirmPassword}
                                        onChange={handleChange}
                                        placeholder="Confirm password"
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() =>
                                            setShowConfirmPassword(!showConfirmPassword)
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? 'Hide confirm password'
                                                : 'Show confirm password'
                                        }
                                    >
                                        {showConfirmPassword ? (
                                            <svg
                                                width="20"
                                                height="20"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.8"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
                                                <circle cx="12" cy="12" r="3" />
                                            </svg>
                                        ) : (
                                            <svg
                                                width="20"
                                                height="20"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.8"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <path d="M3 3l18 18" />
                                                <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                                                <path d="M9.9 4.2A10.7 10.7 0 0 1 12 4c6.5 0 10 8 10 8a17.7 17.7 0 0 1-3.2 4.4" />
                                                <path d="M6.6 6.6C3.7 8.5 2 12 2 12s3.5 8 10 8c1.4 0 2.7-.3 3.9-.8" />
                                            </svg>
                                        )}
                                    </button>
                                </div>

                                {formData.confirmPassword &&
                                    formData.password !== formData.confirmPassword && (
                                        <p className="password-error">
                                            Passwords do not match.
                                        </p>
                                    )}
                            </div>

                        </div>
                        
                        {/* Security Questions */}
                        <div className="security-questions-section">

                            <h3>Security Questions</h3>

                            <p>
                                These questions will be used to recover your account if you forget
                                your password.
                            </p>

                            {formData.security_questions.map((question, index) => (
                                <div className="security-question" key={index}>

                                    <div className="signup-field">
                                        <label>
                                            Security Question {index + 1}
                                            <span className="required">*</span>
                                        </label>

                                        <select
                                            value={question.question_key}
                                            onChange={(e) =>
                                                handleSecurityQuestionChange(
                                                    index,
                                                    'question_key',
                                                    e.target.value
                                                )
                                            }
                                            required
                                        >
                                            <option value="">
                                                Select a question
                                            </option>

                                            {getAvailableQuestions(index).map((option) => (
                                                <option
                                                    key={option.key}
                                                    value={option.key}
                                                >
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="signup-field">
                                        <label>
                                            Your Answer
                                            <span className="required">*</span>
                                        </label>

                                        <input
                                            type="text"
                                            value={question.answer}
                                            onChange={(e) =>
                                                handleSecurityQuestionChange(
                                                    index,
                                                    'answer',
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Enter your answer"
                                            required
                                        />
                                    </div>

                                </div>
                            ))}

                        </div>


                        <p className="terms-text">
                            By signing up, you agree to our{' '}
                            <span>Terms of Use</span> and{' '}
                            <span>Privacy Policy</span>.
                        </p>


                        <button
                            type="submit"
                            className="signup-button"
                        >
                            Create Account
                        </button>

                    </form>


                    <p className="login-prompt">
                        Already have an account?

                        <button
                            type="button"
                            onClick={() => navigate('/login')}
                        >
                            Login
                        </button>
                    </p>

                </div>

            </div>

        </div>
    )
}

export default Signup