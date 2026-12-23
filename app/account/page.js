"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loading } from "../../components/ui";
// Old address: send people to the right place.
export default function Account() { const r = useRouter(); useEffect(() => { r.replace("/settings"); }, [r]); return <div className="rc-center"><Loading /></div>; }
