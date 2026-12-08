INSERT INTO public.customer (custno, custname, address, payterm)
VALUES ('S2C01', 'Sprint 2 Customer', 'Demo address', '30D')
ON CONFLICT (custno) DO NOTHING;

INSERT INTO public.product (prodcode, description, unit)
VALUES ('S2P001', 'Sprint 2 Demo Product', 'ea')
ON CONFLICT (prodcode) DO NOTHING;

INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES
    ('2025-01-01', 'S2P001', 10.00),
    ('2025-06-01', 'S2P001', 12.50)
ON CONFLICT (effdate, prodcode) DO NOTHING;
