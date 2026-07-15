"use client"

import type React from "react"
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { authService } from "../features/api/authService"
import {
  getFirebaseAuthErrorMessage,
  isEmailVerificationRequiredError,
} from "../features/api/firebaseAuthErrors"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert } from "@/components/ui/alert"

const Login: React.FC = () => {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const navigate = useNavigate()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await authService.login({ email, password })
      navigate("/settings")
    } catch (error) {
      if (isEmailVerificationRequiredError(error)) {
        navigate("/verify-email", {
          state: {
            email,
          },
        })
        return
      }

      setError(getFirebaseAuthErrorMessage(error, "login"))
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen ">
      <Card className="w-[350px]">
        <CardHeader>
          <CardTitle>Login</CardTitle>
          <CardDescription>Enter your credentials to access your account</CardDescription>
        </CardHeader>
        <form onSubmit={handleLogin}>
          <CardContent>
            <div className="grid w-full items-center gap-4">
              <div className="flex flex-col space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
              Login
            </Button>
            {error && (
              <Alert variant="destructive" className="mt-4 p-2 text-sm w-full">
                {error}
              </Alert>
            )}
            <p className="mt-4 text-center text-gray-700">
              Sign in with your account to continue.
            </p>
            <p className="mt-2 text-center text-sm text-gray-600">
              Need an account?{" "}
              <Link className="text-blue-700 hover:underline" to="/signup">
                Create one here
              </Link>
              .
            </p>
            <p className="mt-2 text-center text-sm text-gray-600">
              Forgot your password?{" "}
              <Link className="text-blue-700 hover:underline" to="/forgot-password">
                Reset it here
              </Link>
              .
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}

export default Login
