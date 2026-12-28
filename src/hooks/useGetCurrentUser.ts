"use client";
import { authApi } from "@/app/axios/authApi";
import { useAppDispatch } from "@/app/redux/hooks";
import { setLoading, setLoggedUser } from "@/app/redux/selices/userSlices";
import { useEffect } from "react";

export const useGetCurrentUser = () => {
  const dispatch = useAppDispatch();
  useEffect(() => {
    let active = true;

    const fetchUser = async () => {
      dispatch(setLoading(true));
      try {
        const res = await authApi.get("/current-user");
        if (active && res.data?.success) {
          dispatch(setLoggedUser(res.data.user));
        } else if (active) {
          dispatch(setLoggedUser(null));
        }
      } catch {
        if (active) {
          dispatch(setLoggedUser(null));
        }
      } finally {
        if (active) {
          dispatch(setLoading(false));
        }
      }
    };

    fetchUser();
    return () => {
      active = false;
    };
  }, [dispatch]);
};
