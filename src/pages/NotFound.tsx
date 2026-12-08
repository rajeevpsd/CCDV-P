import { ButtonLink, PageHeader } from '../components/ui.tsx'

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" intro="That address doesn't match any section of the trainer." />
      <ButtonLink to="/">Go to Home</ButtonLink>
    </>
  )
}
