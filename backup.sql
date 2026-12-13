--
-- PostgreSQL database dump
--

\restrict R7FXB3kBYbtmE0HUXWZfJ344Zw3p6jf7hIKa8z13KQ5jH33ss6hcQS02UxCR8eb

-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

-- Started on 2026-12-13 12:46:07

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 220 (class 1259 OID 16394)
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    full_name character varying(100) NOT NULL,
    birth_date character varying(20) NOT NULL,
    university character varying(100) NOT NULL,
    province character varying(100) NOT NULL,
    nickname character varying(100) NOT NULL,
    secret_word character varying(100) NOT NULL,
    nickname_hint character varying(255),
    secret_word_hint character varying(255),
    photo_url character varying(255),
    photo_caption character varying(255),
    card_message text,
    card_signature character varying(100),
    created_at timestamp with time zone NOT NULL
);


--
-- TOC entry 219 (class 1259 OID 16393)
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5028 (class 0 OID 0)
-- Dependencies: 219
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- TOC entry 222 (class 1259 OID 16412)
-- Name: wishes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wishes (
    id integer NOT NULL,
    user_id integer NOT NULL,
    wish_content text NOT NULL,
    created_at timestamp with time zone NOT NULL
);


--
-- TOC entry 221 (class 1259 OID 16411)
-- Name: wishes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.wishes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5029 (class 0 OID 0)
-- Dependencies: 221
-- Name: wishes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.wishes_id_seq OWNED BY public.wishes.id;


--
-- TOC entry 4861 (class 2604 OID 16397)
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- TOC entry 4862 (class 2604 OID 16415)
-- Name: wishes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishes ALTER COLUMN id SET DEFAULT nextval('public.wishes_id_seq'::regclass);


--
-- TOC entry 5020 (class 0 OID 16394)
-- Dependencies: 220
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.users (id, full_name, birth_date, university, province, nickname, secret_word, nickname_hint, secret_word_hint, photo_url, photo_caption, card_message, card_signature, created_at) VALUES (1, 'Nguyễn Ngọc Kim Chi', '13/12/2006', 'Trường Đại học Văn Lang', 'Tỉnh Gia Lai', '', '', NULL, NULL, 'https://supabase.com/dashboard/project/xfwxkpgattpylksawqys/storage/files/buckets/birthday-photos?preview=thoivu_pic1.jpg', 'Khoảnh khắc đáng nhớ trong tháng 11', NULL, NULL, '2026-12-13 01:29:35.587401+07');


--
-- TOC entry 5022 (class 0 OID 16412)
-- Dependencies: 222
-- Data for Name: wishes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- TOC entry 5030 (class 0 OID 0)
-- Dependencies: 219
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 1, true);


--
-- TOC entry 5031 (class 0 OID 0)
-- Dependencies: 221
-- Name: wishes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.wishes_id_seq', 1, false);


--
-- TOC entry 4865 (class 2606 OID 16409)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 4870 (class 2606 OID 16423)
-- Name: wishes wishes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishes
    ADD CONSTRAINT wishes_pkey PRIMARY KEY (id);


--
-- TOC entry 4863 (class 1259 OID 16410)
-- Name: ix_users_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_users_id ON public.users USING btree (id);


--
-- TOC entry 4866 (class 1259 OID 16431)
-- Name: ix_wishes_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_wishes_created_at ON public.wishes USING btree (created_at);


--
-- TOC entry 4867 (class 1259 OID 16429)
-- Name: ix_wishes_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_wishes_id ON public.wishes USING btree (id);


--
-- TOC entry 4868 (class 1259 OID 16430)
-- Name: ix_wishes_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_wishes_user_id ON public.wishes USING btree (user_id);


--
-- TOC entry 4871 (class 2606 OID 16424)
-- Name: wishes wishes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishes
    ADD CONSTRAINT wishes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


-- Completed on 2026-12-13 12:46:07

--
-- PostgreSQL database dump complete
--

\unrestrict R7FXB3kBYbtmE0HUXWZfJ344Zw3p6jf7hIKa8z13KQ5jH33ss6hcQS02UxCR8eb

