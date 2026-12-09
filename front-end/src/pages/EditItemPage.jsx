import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button, Input, PageHeader, Sheet } from '../components'
import { getCategories, getItem, updateItem, deleteItem } from '../services/closetService'



const EditItemPage = () => {

  const navigate = useNavigate()

  const { itemId } = useParams()

  const [categories, setCategories] = useState([])
  const [error, setError] = useState('')
  const [name, setName] = useState('')

  const [price, setPrice] = useState('')

  const [category, setCategory] = useState('')
  const [purchaseDate, setPurchaseDate] = useState('')

  const [imageUrl, setImageUrl] = useState(null)
  const [photo, setPhoto] = useState(null)

  const [showDeleteSheet, setShowDeleteSheet] = useState(false)

  useEffect(() => {

    getCategories().then(setCategories).catch(err => setError(err.message))
    
    getItem(itemId).then(item => {

      setName(item.name)
      setPrice(item.price)

      setCategory(item.category)

      setPurchaseDate(item.purchaseDate || '')
      setImageUrl(item.imageUrl)
    }).catch(err => setError(err.message))

  }, [itemId])

  const choosePhoto = event => {

    const file = event.target.files[0]
    if (file) {
      setPhoto(file)
      setImageUrl(URL.createObjectURL(file))

    }
  }

  const saveItem = async () => {

    try {
      // Send the photo file itself so the server saves it and stores its URL.
      // imageUrl here is only a preview that exists in this browser tab.
      const formData = new FormData()
      formData.append('name', name)
      formData.append('category', category)
      formData.append('price', price)
      formData.append('purchaseDate', purchaseDate)
      if (photo) {
        formData.append('photo', photo)
      }
      await updateItem(itemId, formData)
      navigate(`/closet/${itemId}`)
    } catch (err) {
      setError(err.message)
    }
  }

  const removeItem = async () => {

    try {
      await deleteItem(itemId)
      navigate('/closet')
    } catch (err) {
      setShowDeleteSheet(false)
      setError(err.message)
    }

  }

  return (

    <div className="pb-8">

      <div className="flex items-center justify-between pr-4">
        <PageHeader title="Edit item" backTo={`/closet/${itemId}`} />

        <Link to={`/closet/${itemId}`} className="text-sm text-stone-700">Cancel</Link>

      </div>

      <div className="flex flex-col gap-4 px-4">
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        <label className="flex h-44 w-full cursor-pointer items-center justify-center overflow-hidden rounded-2xl bg-stone-200 text-sm text-stone-700">
          {imageUrl ? (

            <img src={imageUrl} alt="Item preview" className="h-full w-full object-cover" />

          ) : (

            'Tap to change photo'
          )}

          <input type="file" accept="image/*" className="hidden" onChange={choosePhoto} />

        </label>


        <Input

          label="Item name"

          value={name}
          onChange={event => setName(event.target.value)}

        />


        <Input

          label="Price"
          type="number"
          min="0"
          prefix="$"
          value={price}
          onChange={event => setPrice(event.target.value)}

        />

        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-700">Category</p>
          <div className="flex flex-wrap gap-2">

            {categories.map(categoryName => (

              <Button
                key={categoryName}
                size="sm"

                variant={category === categoryName ? 'primary' : 'secondary'}
                onClick={() => setCategory(categoryName)}

              >
                {categoryName}

              </Button>

            ))}

          </div>

        </div>

        <Input
          label="Purchase date"
          type="date"
          value={purchaseDate}
          onChange={event => setPurchaseDate(event.target.value)}
        />

        <Button fullWidth disabled={name === '' || price === ''} onClick={saveItem}>

          Save changes

        </Button>
        <Button variant="secondary" fullWidth onClick={() => setShowDeleteSheet(true)}>

          Delete item
        </Button>

      </div>

      <Sheet open={showDeleteSheet} onClose={() => setShowDeleteSheet(false)} title="Delete this item?">

        <p className="mb-6 text-sm text-stone-600">This can&apos;t be undone.</p>
        <div className="flex flex-col gap-3">

          <Button variant="danger" fullWidth onClick={removeItem}>Delete</Button>

          <Button variant="secondary" fullWidth onClick={() => setShowDeleteSheet(false)}>Cancel</Button>

        </div>

      </Sheet>
      
    </div>
  )
}

export default EditItemPage