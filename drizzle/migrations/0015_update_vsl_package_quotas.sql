CREATE OR REPLACE FUNCTION public.apply_client_package()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.package IS DISTINCT FROM OLD.package THEN
    IF NEW.package = 'base' THEN NEW.monthly_fee := 279; NEW.pkg_video := 0;
    ELSIF NEW.package = 'vsl3' THEN NEW.monthly_fee := 675; NEW.pkg_video := 4;
    ELSIF NEW.package = 'vsl5' THEN NEW.monthly_fee := 972; NEW.pkg_video := 7;
    END IF;
  END IF;
  RETURN NEW;
END $function$;