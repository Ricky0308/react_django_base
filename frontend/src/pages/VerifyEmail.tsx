"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { getAuth, onAuthStateChanged } from "firebase/auth"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { authService } from "../features/api/authService"
import {
  getFirebaseAuthErrorMessage,
  isEmailVerificationRequiredError,
} from "../features/api/firebaseAuthErrors"
import { firebaseApp } from "../lib/firebase"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert } from "@/components/ui/alert"

type VerifyEmailLocationState = {
  email?: string
}

const VerifyEmail: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const auth = useMemo(() => getAuth(firebaseApp), [])
  const state = location.state as VerifyEmailLocationState | null
  const [email, setEmail] = useState(state?.email ?? auth.currentUser?.email ?? "")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setEmail(user?.email ?? state?.email ?? "")
    })
  }, [auth, state?.email])

  const handleResend = async () => {
    setError("")
    setSuccess("")

    try {
      await authService.resendEmailVerification()
      setSuccess("We sent a new verification email. Open the link in that message, then continue.")
    } catch (error) {
      setError(getFirebaseAuthErrorMessage(error, "verifyEmail"))
    }
  }

  const handleContinue = async () => {
    setError("")
    setSuccess("")

    try {
      await authService.completeVerifiedEmailLogin()
      navigate("/settings")
    } catch (error) {
      if (isEmailVerificationRequiredError(error)) {
        setError("Your email is not verified yet. Open the verification link, then try again.")
        return
      }

      setError(getFirebaseAuthErrorMessage(error, "verifyEmail"))
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen">
      <Card className="w-[420px]">
        <CardHeader>
          <CardTitle>Verify your email</CardTitle>
          <CardDescription>
            Before you can use this service, please verify the email address for your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <p className="font-medium text-slate-900">Email</p>
            <p className="mt-1 break-all">{email || "Unavailable"}</p>
          </div>
          <p className="text-sm text-slate-600">
            We sent a verification link to your email address. Open that link, then come back here.
          </p>
          {error && (
            <Alert variant="destructive" className="text-sm">
              {error}
            </Alert>
          )}
          {success && (
            <Alert className="text-sm">
              {success}
            </Alert>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button
            className="w-full bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-400 transition-colors duration-800 focus:outline-none"
            onClick={handleContinue}
            type="button"
          >
            I&apos;ve verified my email
          </Button>
          <Button
            className="w-full"
            onClick={handleResend}
            type="button"
            variant="outline"
          >
            Resend verification email
          </Button>
          <p className="text-center text-sm text-gray-600">
            Want to use a different account?{" "}
            <Link className="text-blue-700 hover:underline" to="/login">
              Back to login
            </Link>
            .
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}

export default VerifyEmail
