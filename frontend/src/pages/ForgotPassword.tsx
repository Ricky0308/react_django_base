"use client"

import type React from "react"
import { useState } from "react"
import { Link } from "react-router-dom"
import { authService } from "../features/api/authService"
import { getFirebaseAuthErrorMessage } from "../features/api/firebaseAuthErrors"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert } from "@/components/ui/alert"

const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    try {
      await authService.sendPasswordReset(email)
      setSuccess("If an account exists for this email, a reset link has been sent.")
    } catch (error) {
      setError(getFirebaseAuthErrorMessage(error, "passwordReset"))
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen">
      <Card className="w-[380px]">
        <CardHeader>
          <CardTitle>Reset password</CardTitle>
          <CardDescription>Enter your email address and we&apos;ll send you a reset link</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent>
            <div className="grid w-full items-center gap-4">
              <div className="flex flex-col space-y-1.5">
                <Label htmlFor="reset-email">Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col">
            <Button
              className="w-full flex items-center gap-2 bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-400 transition-colors duration-800 focus:outline-none"
              type="submit"
            >
              Send reset link
            </Button>
            {error && (
              <Alert variant="destructive" className="mt-4 p-2 text-sm w-full">
                {error}
              </Alert>
            )}
            {success && (
              <Alert className="mt-4 p-2 text-sm w-full">
                {success}
              </Alert>
            )}
            <p className="mt-4 text-center text-sm text-gray-600">
              Remembered your password?{" "}
              <Link className="text-blue-700 hover:underline" to="/login">
                Back to login
              </Link>
              .
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}

export default ForgotPassword
