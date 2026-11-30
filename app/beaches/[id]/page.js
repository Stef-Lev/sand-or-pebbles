import BeachDetails from "../../../components/beach-details";

export default async function ShowBeach({ params }) {
  const { id } = await params;
  return <BeachDetails id={id} />;
}
