import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, PageHeader, Sheet } from '../components'
import { getToken, logOut } from '../services/authService'
import { deleteAccount, getProfile, uploadPhoto } from '../services/profileService'

export default function ProfilePage() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [isWorking, setIsWorking] = useState(false)

  const [photoError, setPhotoError] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  const [showLogout, setShowLogout] = useState(false)
  const [showDelete, setShowDelete] = useState(false)

  useEffect(() => {
    if (!getToken()) {
      navigate('/login', { replace: true })
      return
    }

    let ignore = false
    getProfile()
      .then((profile) => {
        if (!ignore) setUser(profile)
      })
      .catch((error) => {
        if (!ignore) setLoadError(error.message)
      })
    return () => {
      ignore = true
    }
  }, [navigate])

  async function handlePhotoChange(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return

    setPhotoError('')
    setIsUploading(true)
    try {
      const updated = await uploadPhoto(file)
      setUser(updated)
    } catch (error) {
      setPhotoError(error.message)
    } finally {
      setIsUploading(false)
    }
  }

  async function handleLogOut() {
    setIsWorking(true)
    try {
      await logOut()
    } catch {
    }
    navigate('/welcome')
  }

  async function handleDelete() {
    setDeleteError('')
    setIsWorking(true)
    try {
      await deleteAccount()
      navigate('/welcome')
    } catch (error) {
      setDeleteError(error.message)
      setIsWorking(false)
    }
  }

  if (loadError) {
    return (
      <div className="pb-8">
        <PageHeader title="Profile" />
        <div className="px-4">
          <p role="alert" className="text-sm text-red-600">{loadError}</p>
          <Link to="/login" className="mt-4 inline-block font-medium text-stone-900 underline">
            Log in
          </Link>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="pb-8">
        <PageHeader title="Profile" />
        <p className="px-4 text-sm text-stone-500">Loading…</p>
      </div>
    )
  }

  return (
    <div className="pb-8">
      <PageHeader title="Profile" />

      <div className="flex items-center gap-4 px-4">
        {user.photoUrl ? (
          <img src={user.photoUrl} alt="Profile" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <div className="h-20 w-20 rounded-full bg-stone-200"></div>
        )}

        <div>
          <p className="font-semibold">{user.name}</p>
          <p className="text-sm text-stone-500">{user.email}</p>

          <label className="mt-2 block cursor-pointer text-sm font-medium">
            {isUploading ? 'Uploading…' : 'Edit profile picture'}
            <input type="file" accept="image/*" onChange={handlePhotoChange} disabled={isUploading} className="hidden" />
          </label>
          {photoError && <p role="alert" className="mt-1 text-sm text-red-600">{photoError}</p>}
        </div>
      </div>


      <div className="mt-8 px-4">
        <h2 className="text-xs font-semibold text-stone-500">ACCOUNT</h2>

          <button type="button" onClick={() => navigate('/profile/edit-email')} className="flex w-full justify-between border-b border-stone-200 py-3 text-sm">
            <span>Edit email</span>
            <span>&gt;</span>
          </button>
          <button type="button" onClick={() => navigate('/profile/reset-password')} className="flex w-full justify-between border-b border-stone-200 py-3 text-sm">
            <span>Change password</span>
            <span>&gt;</span>
          </button>
      </div>

      <div className="mt-8 flex flex-col gap-3 px-4">
        <Button fullWidth onClick={() => setShowLogout(true)}>
          Log out
        </Button>
        <Button variant="secondary" fullWidth onClick={() => setShowDelete(true)}>
          Delete account
        </Button>
      </div>

      <Sheet open={showLogout} onClose={() => setShowLogout(false)} title="Log out?">
        <div className="flex flex-col gap-3">
          <Button fullWidth onClick={handleLogOut} disabled={isWorking}>
            Log out
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setShowLogout(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>

      <Sheet open={showDelete} onClose={() => setShowDelete(false)} title="Delete your account?">
        <p className="mb-4 text-sm text-stone-600">This can't be undone.</p>
        {deleteError && (
          <p role="alert" className="mb-4 text-sm text-red-600">{deleteError}</p>
        )}
        <div className="flex flex-col gap-3">
          <Button variant="danger" fullWidth onClick={handleDelete} disabled={isWorking}>
            Delete account
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setShowDelete(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </div>
  )
}